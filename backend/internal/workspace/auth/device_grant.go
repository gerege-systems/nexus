/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth

// Device grants: a phone that stays signed in.
//
// A session lives twelve hours at most by default (session.ttl, which a
// deployment may set from one hour to ninety days; DefaultSessionTTL) and
// ninety minutes unused (DefaultIdleTimeout). That is right for a browser and
// wrong for a person's own phone: the native client opens from its Keychain snapshot as
// "signed in", every wallet call then answers 401 once the session is gone,
// and the only way back was a whole e-ID sign-in again — several times a day
// (Gerege App, 2026-10-23).
//
// A grant is the refresh token a native client keeps in its Keychain. It is
// minted only right after a strong sign-in (the passkey rule: within
// PasskeySignInWindow, by one of StrongSignInMethods), and exchanged for a
// fresh session at /auth/device-grants/refresh. Every exchange spends the
// token and hands back its successor in the same family (migration 00158); a
// spent token presented again means two holders of one token, and the whole
// family is revoked — the thief and the owner both sign in again, which is the
// only safe answer when we cannot tell them apart.
//
// A refreshed session is recorded as auth_method "device", which is not in
// StrongSignInMethods: a stolen grant can keep a session going but cannot use
// it to add a passkey, mint another grant, or pass any other step-up.
//
// Lifetimes: a grant unused for DeviceGrantIdle expires; a family, however
// often refreshed, ends DeviceGrantLifetime after the sign-in that began it.
// Signing out everywhere, a password change and a reset revoke every grant
// with the sessions (revokeIn).

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

const (
	// DeviceGrantIdle is how long a grant may go unused.
	DeviceGrantIdle = 90 * 24 * time.Hour
	// DeviceGrantLifetime bounds a family from the sign-in that began it.
	DeviceGrantLifetime = 365 * 24 * time.Hour
	// DeviceGrantMethod is the auth_method a refreshed session carries.
	DeviceGrantMethod = "device"
	// DeviceGrantInvalid is the one code every refused refresh answers.
	DeviceGrantInvalid = "device_grant_invalid"

	maxDeviceName      = 64
	maxDeviceGrantBody = 4 << 10
	// The columns' lengths (migration 00158, as workspace.sessions has them).
	maxGrantAgent = 512
	maxGrantIP    = 64
)

// clip cuts s to at most n runes, for a column with a length.
func clip(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	return string([]rune(s)[:n])
}

// errGrantSpent is a token that was already exchanged — see the package note.
var errGrantSpent = errors.New("device grant presented again after it was spent")

// grant is a stored row as a refresh needs it.
type grant struct {
	id, familyID, userID, method, device string
	familyStarted, expires               time.Time
	used, revoked                        *time.Time
	// The person has asked for their account to be deleted (migration 00157).
	leaving bool
	// The account has been switched off (registry.users.active).
	inactive bool
}

// grantExpiry is when a grant minted now in a family begun at started expires.
func grantExpiry(now, started time.Time) time.Time {
	idle := now.Add(DeviceGrantIdle)
	if end := started.Add(DeviceGrantLifetime); end.Before(idle) {
		return end
	}
	return idle
}

// HandleDeviceGrantIssue mints a grant for the device in front of a fresh
// sign-in. The token is shown once; only its digest is stored.
func (h *Handlers) HandleDeviceGrantIssue(w http.ResponseWriter, r *http.Request) {
	claims, err := UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	fresh, err := h.sessions.SignedInRecently(r.Context(), TokenFromRequest(r), PasskeySignInWindow, StrongSignInMethods)
	if err != nil {
		httpx.ServerError(w, r, err, "could not check the session")
		return
	}
	if !fresh {
		httpx.JSON(w, http.StatusForbidden, map[string]string{
			"error": "keeping this device signed in needs a fresh sign-in", "code": "fresh_sign_in_required",
		})
		return
	}
	var req struct {
		DeviceName string `json:"device_name"`
	}
	if r.ContentLength != 0 {
		if err := httpx.DecodeLimited(r, &req, maxDeviceGrantBody); err != nil {
			httpx.Error(w, http.StatusBadRequest, "invalid request")
			return
		}
	}
	device := clip(strings.TrimSpace(req.DeviceName), maxDeviceName)

	var method string
	ctx := nexus.WithoutWorkspace(r.Context())
	if err := h.db.QueryRow(ctx,
		`SELECT auth_method FROM workspace.sessions WHERE token_hash = $1`,
		HashSessionToken(TokenFromRequest(r))).Scan(&method); err != nil {
		httpx.ServerError(w, r, err, "could not read the session")
		return
	}

	now := time.Now()
	token := newToken()
	expires := grantExpiry(now, now)
	if _, err := h.db.Exec(ctx,
		`INSERT INTO registry.device_grants
		     (family_id, user_id, token_hash, device_name, auth_method, user_agent, ip_address,
		      family_started_at, expires_at)
		 VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8, $9)`,
		uuid.NewString(), claims.UserID, secrethash.Hex(token), device, method,
		clip(r.UserAgent(), maxGrantAgent), clip(security.ClientIP(r), maxGrantIP), now, expires); err != nil {
		slog.Error("could not store a device grant", "user_id", claims.UserID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not keep this device signed in")
		return
	}
	audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "auth.device_grant_issued", "user",
		map[string]any{"device": device, "method": method})
	httpx.JSON(w, http.StatusCreated, map[string]any{"refresh_token": token, "expires_at": expires})
}

// HandleDeviceGrantRefresh exchanges a grant for a session and the grant's
// successor. Every refusal answers the same 401: which check failed is for
// the log, not for whoever is holding the token.
//
// The session comes back twice: as the cookie, and as session_token in the
// body for a client that cannot keep a cookie — an add-in framed on another
// site (Word for the web's pane on office.com), where a SameSite=Lax cookie is
// neither set nor sent; it sends the token as Authorization: Bearer, which
// TokenFromRequest already reads. It is no more than the grant's holder could
// get already: the grant is the long-lived secret, the session the short one.
func (h *Handlers) HandleDeviceGrantRefresh(w http.ResponseWriter, r *http.Request) {
	var req struct {
		RefreshToken string `json:"refresh_token"`
	}
	refuse := func(reason string, err error) {
		slog.Info("refused a device grant refresh", "reason", reason, "error", err)
		telemetry.RecordLogin(telemetry.LoginDevice, false)
		httpx.JSON(w, http.StatusUnauthorized, map[string]string{
			"error": "sign in again on this device", "code": DeviceGrantInvalid,
		})
	}
	if err := httpx.DecodeLimited(r, &req, maxDeviceGrantBody); err != nil || req.RefreshToken == "" {
		httpx.Error(w, http.StatusBadRequest, "invalid request")
		return
	}

	ctx := nexus.WithoutWorkspace(r.Context())
	tokenHash := secrethash.Hex(req.RefreshToken)
	now := time.Now()

	// answered ends the request when a look at the grant found an error or a
	// grant that cannot be exchanged, and reports whether it did.
	answered := func(g grant, reason string, err error) bool {
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			refuse("unknown", nil)
		case err != nil:
			httpx.ServerError(w, r, err, "login service unavailable")
		case reason == grantSpent:
			audit.Record(r.Context(), audit.NoTenant, g.userID, "auth.device_grant_reused", "user",
				map[string]any{"device": g.device})
			refuse(reason, errGrantSpent)
		case reason != "":
			refuse(reason, nil)
		default:
			return false
		}
		return true
	}

	// The first look, in a transaction that ends before the session is issued.
	current, reason, err := h.withGrant(ctx, tokenHash, now, nil)
	if answered(current, reason, err) {
		return
	}

	// The session first, before the grant is spent: if it cannot be issued (a
	// suspended organisation, a deployment not launched) the grant must stay
	// unspent, or the client's next try would read as a stolen token.
	//
	// No transaction is open across it. Both calls below take a connection of
	// their own, and a refresh that held the grant's row lock while it waited
	// for a second connection is a pool that deadlocks on itself as soon as as
	// many refreshes arrive together as it has connections.
	tenantID, err := h.FirstTenantFor(ctx, current.userID)
	if err != nil {
		slog.Error("could not open a workspace for a refreshed device", "user_id", current.userID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "login service unavailable")
		return
	}
	session, sessionExpires, err := h.IssueSession(r, current.userID, tenantID, DeviceGrantMethod)
	if err != nil {
		ReportSessionFailure(w, err)
		return
	}

	// Spent under the row lock, after looking again: between the two looks
	// another request may have exchanged or revoked this grant, and it is then
	// answered exactly as it would have been at the first — one token exchanged
	// twice ends the family, and the session issued above goes with it.
	next := newToken()
	nextExpires := grantExpiry(now, current.familyStarted)
	_, reason, err = h.withGrant(ctx, tokenHash, now, func(tx pgx.Tx, g grant) error {
		if _, err := tx.Exec(ctx,
			`UPDATE registry.device_grants SET used_at = NOW() WHERE id = $1`, g.id); err != nil {
			return fmt.Errorf("spend a device grant: %w", err)
		}
		if _, err := tx.Exec(ctx,
			`INSERT INTO registry.device_grants
			     (family_id, user_id, token_hash, device_name, auth_method, user_agent, ip_address,
			      family_started_at, expires_at)
			 VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8, $9)`,
			g.familyID, g.userID, secrethash.Hex(next), g.device, g.method,
			clip(r.UserAgent(), maxGrantAgent), clip(security.ClientIP(r), maxGrantIP), g.familyStarted, nextExpires); err != nil {
			return fmt.Errorf("rotate a device grant: %w", err)
		}
		return nil
	})
	if err != nil || reason != "" {
		if rerr := h.sessions.Revoke(r.Context(), session); rerr != nil {
			slog.Error("could not revoke the session of a device refresh that did not complete",
				"user_id", current.userID, "error", rerr)
		}
		answered(current, reason, err)
		return
	}

	SetSessionCookie(w, session, sessionExpires)
	audit.Record(r.Context(), tenantID, current.userID, "auth.login_success", "user",
		map[string]any{"method": DeviceGrantMethod, "device": current.device})
	telemetry.RecordLogin(telemetry.LoginDevice, true)
	httpx.JSON(w, http.StatusOK, map[string]any{
		"expires_at":         sessionExpires,
		"session_token":      session,
		"refresh_token":      next,
		"refresh_expires_at": nextExpires,
		"user":               map[string]any{"id": current.userID, "tenant_id": tenantID},
	})
}

// HandleDeviceGrantRevoke ends the family of the grant presented — what a
// client sends when the person signs out. It answers 204 whatever the token
// was, so it cannot be used to learn whether one exists.
func (h *Handlers) HandleDeviceGrantRevoke(w http.ResponseWriter, r *http.Request) {
	var req struct {
		RefreshToken string `json:"refresh_token"`
	}
	if err := httpx.DecodeLimited(r, &req, maxDeviceGrantBody); err != nil || req.RefreshToken == "" {
		httpx.Error(w, http.StatusBadRequest, "invalid request")
		return
	}
	ctx := nexus.WithoutWorkspace(r.Context())
	if _, err := h.db.Exec(ctx,
		`UPDATE registry.device_grants SET revoked_at = NOW()
		  WHERE revoked_at IS NULL
		    AND family_id = (SELECT family_id FROM registry.device_grants WHERE token_hash = $1)`,
		secrethash.Hex(req.RefreshToken)); err != nil {
		slog.Error("could not revoke a device grant", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign this device out")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Why a grant cannot be exchanged, as the refusal's log line names it.
const (
	grantSpent   = "spent"
	grantRevoked = "revoked"
	grantLeaving = "account deletion scheduled"
	// grantInactive is an account the operator console switched off.
	grantInactive = "account inactive"
	grantExpired  = "expired"
)

// refusal is why g cannot be exchanged at now, or "" when it can.
func (g grant) refusal(now time.Time) string {
	switch {
	case g.used != nil:
		return grantSpent
	case g.revoked != nil:
		return grantRevoked
	case g.leaving:
		// A refreshed session would read as the person signing in again and
		// cancel the deletion they scheduled (sign_in_keeps_the_account); a
		// phone in a pocket must not undo that. Scheduling also revokes the
		// grants (00158) — this is the second wall.
		return grantLeaving
	case g.inactive:
		return grantInactive
	case !g.expires.After(now) || !g.familyStarted.Add(DeviceGrantLifetime).After(now):
		return grantExpired
	}
	return ""
}

// withGrant reads the grant under its row lock, in a transaction of its own,
// and answers why it cannot be exchanged ("" when it can).
//
// A spent grant presented again ends its family here, committed on its own so
// that the refusal cannot roll the revocation back. For a grant that can be
// exchanged, spend — when given — runs under the same lock and is committed
// with it; with no spend the lock is let go as the transaction ends.
func (h *Handlers) withGrant(ctx context.Context, tokenHash string, now time.Time,
	spend func(pgx.Tx, grant) error) (grant, string, error) {
	tx, err := h.db.Begin(ctx)
	if err != nil {
		return grant{}, "", fmt.Errorf("begin a device grant transaction: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	g, err := lockGrant(ctx, tx, tokenHash)
	if err != nil {
		return grant{}, "", fmt.Errorf("read a device grant: %w", err)
	}
	reason := g.refusal(now)
	switch {
	case reason == grantSpent:
		// The refusal stands either way; a family that could not be ended is
		// a stolen token still alive, so it is said out loud.
		err := revokeFamily(ctx, tx, g.familyID)
		if err == nil {
			err = tx.Commit(ctx)
		}
		if err != nil {
			slog.Error("could not revoke the family of a device grant presented again",
				"user_id", g.userID, "error", err)
		}
		return g, reason, nil
	case reason != "" || spend == nil:
		return g, reason, nil
	}
	if err := spend(tx, g); err != nil {
		return g, "", err
	}
	if err := tx.Commit(ctx); err != nil {
		return g, "", fmt.Errorf("commit a device grant exchange: %w", err)
	}
	return g, "", nil
}

func lockGrant(ctx context.Context, tx pgx.Tx, tokenHash string) (grant, error) {
	var g grant
	err := tx.QueryRow(ctx,
		`SELECT g.id::text, g.family_id::text, g.user_id::text, g.auth_method, g.device_name,
		        g.family_started_at, g.expires_at, g.used_at, g.revoked_at,
		        u.deletion_scheduled_at IS NOT NULL, NOT u.active
		   FROM registry.device_grants g
		   JOIN registry.users u ON u.id = g.user_id
		  WHERE g.token_hash = $1 FOR UPDATE OF g`, tokenHash).
		Scan(&g.id, &g.familyID, &g.userID, &g.method, &g.device,
			&g.familyStarted, &g.expires, &g.used, &g.revoked, &g.leaving, &g.inactive)
	return g, err
}

func revokeFamily(ctx context.Context, tx pgx.Tx, familyID string) error {
	_, err := tx.Exec(ctx,
		`UPDATE registry.device_grants SET revoked_at = NOW()
		  WHERE family_id = $1::uuid AND revoked_at IS NULL`, familyID)
	if err != nil {
		return fmt.Errorf("revoke a device grant family: %w", err)
	}
	return nil
}

// DeleteExpiredDeviceGrants drops grants that can no longer be exchanged,
// a week after the fact — the session sweep's rule. A spent grant is kept
// until it would have expired: it is the evidence a replay is caught by, and
// a spent token nobody remembers would be refused as unknown instead of
// revoking the family it was stolen from.
func (s *SessionStore) DeleteExpiredDeviceGrants(ctx context.Context) (int64, error) {
	tag, err := s.db.Exec(nexus.WithoutWorkspace(ctx),
		`DELETE FROM registry.device_grants
		  WHERE expires_at < NOW() - INTERVAL '7 days'
		     OR revoked_at < NOW() - INTERVAL '7 days'`)
	if err != nil {
		return 0, err
	}
	return tag.RowsAffected(), nil
}
