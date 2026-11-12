/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The tenant-facing half of two things the control plane starts: choosing a
 * password from an invitation or a reset, and stepping into an organisation as
 * somebody who works there.
 */

package access

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/emailverify"
)

// Both flows here start in the console, on another hostname, and finish here.
// They have to: a cookie belongs to one host, and the person setting a password
// is not an operator — they are a citizen with a link, reaching the tenant
// plane on the address every tenant uses.
//
// Both are therefore unauthenticated endpoints that accept a token — which is
// the shape that has to be got right. In both cases the token is
//
//	256 bits of crypto/rand, stored only as a SHA-256 digest,
//	single-use (claimed with a conditional UPDATE, not read-then-write),
//	short-lived, and useless for anything but the one act it names.
//
// The conditional UPDATE is the part worth being deliberate about: two
// requests arriving together must not both find an unredeemed row.

// minChosenPasswordLength is what somebody setting their own password is held
// to. Long rather than complicated: a length rule is the one requirement that
// reliably adds entropy without teaching people to write it on a note.
const minChosenPasswordLength = 10

// maxRecoveryBody bounds these bodies. A token and a password.
const maxRecoveryBody = 4 << 10

// codeRefused is the one answer to a redemption the code does not carry: an
// address with no live grant, a wrong code and a spent code all read the same,
// status and body, so the answer does not say which addresses are waiting on
// an invitation or a reset.
const codeRefused = "that code is not right or is no longer valid; check it or ask for a new one"

// redeemRefusalFloor is the least time such a refusal takes. Only a live grant
// asks the verification service, which is a network call the other refusals do
// not make; holding every refusal to one floor keeps the clock from saying what
// the body no longer does. A check slower than the floor still shows, which is
// the service being slow rather than an answer about the address.
const redeemRefusalFloor = time.Second

// waitOut holds the caller until floor has passed since started, or the
// request ends.
func waitOut(ctx context.Context, started time.Time, floor time.Duration) {
	remaining := floor - time.Since(started)
	if remaining <= 0 {
		return
	}
	timer := time.NewTimer(remaining)
	defer timer.Stop()
	select {
	case <-ctx.Done():
	case <-timer.C:
	}
}

// passwordNamesTheAccount reports a chosen password that is the account's own
// e-mail address or the name in front of its @ — the first two guesses anybody
// makes, and the only ones this check can know without a list of common
// passwords, which this platform does not carry.
func passwordNamesTheAccount(password, email string) bool {
	password = strings.ToLower(strings.TrimSpace(password))
	email = strings.ToLower(strings.TrimSpace(email))
	local, _, _ := strings.Cut(email, "@")
	return password == email || password == local
}

// HandleCredentialRedeemCode finishes an invitation or a reset the console
// started: the person gives their e-mail, the code the verification service
// mailed them and the password they choose.
//
// The code is checked against the person's newest live grant only, and each
// check spends one of the verification's few attempts (emailverify.Check), so
// guessing is bounded per grant as well as by the sign-in budget in front of
// this route. Every refusal about the code — no live grant for the address, a
// wrong code, a spent one — is the same answer after the same wait (codeRefused,
// redeemRefusalFloor).
func (h *Handlers) HandleCredentialRedeemCode(w http.ResponseWriter, r *http.Request) {
	started := time.Now()
	refuse := func() {
		waitOut(r.Context(), started, h.refusalFloor)
		httpx.Error(w, http.StatusGone, codeRefused)
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxRecoveryBody)
	var req struct {
		Email    string `json:"email"`
		Code     string `json:"code"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Email) == "" || strings.TrimSpace(req.Code) == "" {
		httpx.Error(w, http.StatusBadRequest, "an e-mail, a code and a password are required")
		return
	}
	if len(req.Password) < minChosenPasswordLength {
		httpx.Error(w, http.StatusBadRequest, "choose a password of at least 10 characters")
		return
	}
	// Judged against what was typed, not against a stored row: the answer is
	// the same whether or not the address has an account.
	if passwordNamesTheAccount(req.Password, req.Email) {
		httpx.Error(w, http.StatusBadRequest, "choose a password that is not your e-mail address")
		return
	}
	if h.checkCode == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "this deployment cannot check codes")
		return
	}

	var grantID, verificationID string
	err := h.db.QueryRow(r.Context(),
		`SELECT g.id::text, g.verification_id::text
		   FROM registry.credential_grants g
		   JOIN registry.users u ON u.id = g.user_id
		  WHERE lower(u.email) = lower($1) AND g.redeemed_at IS NULL AND g.expires_at > NOW()
		    AND g.verification_id IS NOT NULL
		  ORDER BY g.created_at DESC LIMIT 1`,
		strings.TrimSpace(req.Email)).Scan(&grantID, &verificationID)
	if errors.Is(err, pgx.ErrNoRows) {
		refuse()
		return
	}
	if err != nil {
		slog.Error("could not find a credential grant", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "that could not be saved")
		return
	}
	switch err := h.checkCode(r.Context(), verificationID, req.Code); {
	case errors.Is(err, emailverify.ErrWrongCode), errors.Is(err, emailverify.ErrCodeSpent):
		refuse()
		return
	case err != nil:
		slog.Error("could not check a mailed code", "error", err)
		httpx.Error(w, http.StatusBadGateway, "the code could not be checked; try again")
		return
	}

	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		slog.Error("could not hash a chosen password", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "that could not be saved")
		return
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.ServerError(w, r, err, "that could not be saved")
		return
	}
	defer func() { _ = tx.Rollback(r.Context()) }()

	var userID, purpose string
	err = tx.QueryRow(r.Context(),
		`UPDATE registry.credential_grants SET redeemed_at = NOW()
		  WHERE id = $1::uuid AND redeemed_at IS NULL AND expires_at > NOW()
		RETURNING user_id::text, purpose`, grantID).Scan(&userID, &purpose)
	if errors.Is(err, pgx.ErrNoRows) {
		refuse()
		return
	}
	if err != nil {
		slog.Error("could not claim a credential grant", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "that could not be saved")
		return
	}
	if _, err := tx.Exec(r.Context(),
		`UPDATE registry.users SET password_hash = $2, password_set_at = NOW(), failed_login_attempts = 0, locked_until = NULL
		  WHERE id = $1::uuid`, userID, hash); err != nil {
		slog.Error("could not set a chosen password", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "that could not be saved")
		return
	}
	// Every session the account had, ended, and every OAuth2 token carried
	// out of them. Somebody who has just been given a new password is often
	// somebody whose old one was known to a person it should not have been.
	if err := auth.RevokeAllForUserIn(r.Context(), tx, userID); err != nil {
		slog.Error("could not end the sessions after a password change", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "that could not be saved")
		return
	}
	// Last before the commit: a password nobody can trace is not set.
	if err := audit.RecordTx(r.Context(), tx, audit.NoTenant, userID, "auth.password_set", "user",
		map[string]any{"purpose": purpose}); err != nil {
		httpx.ServerError(w, r, err, "that could not be saved")
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		httpx.ServerError(w, r, err, "that could not be saved")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

// HandleImpersonationRedeem exchanges the console's handover for a session.
//
// This is where an operator becomes, for thirty minutes, somebody who works at
// the organisation. Everything about the session says so: it carries
// impersonated_by, which /me reports, which the shell turns into a banner
// nobody can dismiss, and which every audit row written from it is marked
// with.
func (h *Handlers) HandleImpersonationRedeem(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxRecoveryBody)
	var req struct {
		Token string `json:"token"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Token == "" {
		httpx.Error(w, http.StatusBadRequest, "a handover token is required")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.ServerError(w, r, err, "that could not be started")
		return
	}
	defer func() { _ = tx.Rollback(r.Context()) }()

	var impersonationID, tenantID, userID, operatorID, operatorEmail, reason string
	var endsAt time.Time
	err = tx.QueryRow(r.Context(),
		`UPDATE registry.operator_impersonations SET redeemed_at = NOW()
		  WHERE handover_hash = $1 AND redeemed_at IS NULL AND handover_expires_at > NOW()
		RETURNING id::text, tenant_id::text, user_id::text, operator_id::text,
		          operator_email, reason, ends_at`,
		secrethash.Hex(req.Token)).
		Scan(&impersonationID, &tenantID, &userID, &operatorID, &operatorEmail, &reason, &endsAt)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusGone, "that handover has already been used or has expired")
		return
	}
	if err != nil {
		slog.Error("could not claim an impersonation handover", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "that could not be started")
		return
	}

	// Checked here as well as in the console: the organisation may have been
	// suspended in the minute between the operator asking and following the
	// link, and a suspension that impersonation could step around would not be
	// a suspension.
	if suspended, _ := h.authn.TenantSuspended(r.Context(), tenantID); suspended {
		httpx.Error(w, http.StatusForbidden, auth.ErrTenantSuspended.Error())
		return
	}

	token, err := newImpersonationSession(r, tx, userID, tenantID, operatorID, endsAt)
	if err != nil {
		slog.Error("could not create an impersonation session", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "that could not be started")
		return
	}

	// The organisation's own trail again, now that it has actually happened.
	// The console wrote "requested" when the link was minted; this is the row
	// that says somebody walked through the door.
	if _, err := tx.Exec(r.Context(),
		`INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
		 VALUES ($1::uuid, $2, 'security.impersonation.started', $3, $4)`,
		tenantID, "operator:"+operatorID, userID,
		map[string]any{
			"operator_email": operatorEmail,
			"reason":         reason,
			"ends_at":        endsAt,
		}); err != nil {
		slog.Error("could not record the start of an impersonation", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "that could not be started")
		return
	}

	if err := tx.Commit(r.Context()); err != nil {
		httpx.ServerError(w, r, err, "that could not be started")
		return
	}

	slog.Warn("an operator is acting inside an organisation",
		"operator_email", operatorEmail, "tenant_id", tenantID, "user_id", userID,
		"ends_at", endsAt, "reason", reason)

	auth.SetSessionCookie(w, token, endsAt)
	httpx.JSON(w, http.StatusOK, map[string]any{
		"status": "started", "ends_at": endsAt, "operator": operatorEmail,
	})
}

// newImpersonationSession writes the borrowed session.
//
// It does not go through auth.SessionStore.Create, and the difference is the
// whole point: this session expires when the impersonation does rather than
// after the usual twelve hours, and it carries the operator's id so that
// everything downstream can tell what it is.
func newImpersonationSession(r *http.Request, tx pgx.Tx, userID, tenantID, operatorID string, endsAt time.Time) (string, error) {
	token, err := auth.NewSessionToken()
	if err != nil {
		return "", err
	}
	if _, err := tx.Exec(r.Context(),
		`INSERT INTO workspace.sessions (token_hash, user_id, tenant_id, auth_method, user_agent, ip_address,
		                       expires_at, impersonated_by)
		 VALUES ($1, $2::uuid, $3::uuid, 'impersonation', $4, $5, $6, $7::uuid)`,
		auth.HashSessionToken(token), userID, tenantID, r.UserAgent(),
		security.ClientIP(r), endsAt, operatorID); err != nil {
		return "", err
	}
	return token, nil
}

// EndImpersonations closes the impersonation rows whose sessions have run out,
// so that the console and the organisation both show a visit as finished
// rather than open for ever.
func (h *Handlers) EndImpersonations(ctx context.Context) {
	sweepCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	if _, err := h.db.Exec(sweepCtx,
		`UPDATE registry.operator_impersonations SET ended_at = NOW()
		  WHERE ended_at IS NULL AND ends_at <= NOW()`); err != nil {
		slog.Warn("could not close the finished impersonations", "error", err)
	}
}
