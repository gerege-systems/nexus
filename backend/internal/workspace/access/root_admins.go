/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The root making an organisation's administrators.
 *
 * An organisation's founder is its root and nothing more (migration 00194):
 * not an administrator by default. The root names administrators — itself
 * included — by register number. Itself, at once; anybody else approves an
 * e-ID request on their own phone, and only that person, proven by e-ID, is
 * made administrator. The root takes the administrator role back the same
 * way; nobody takes root away (transferring root is out of scope).
 */

package access

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	kerneleid "github.com/gerege-systems/nexus/backend/internal/platform/eid"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// AdminInviteRail is what inviting an administrator by e-ID needs, handed in
// by the composition root: this package imports neither the e-ID service nor
// the accounts package.
type AdminInviteRail struct {
	// Start pushes an approval request carrying displayText to regNumber.
	Start func(ctx context.Context, regNumber, displayText string) (*nexus.SignatureCeremony, error)
	// Poll answers the rail's state (rp.State*) and, once complete, who approved.
	Poll func(ctx context.Context, sessionID string) (state string, identity *kerneleid.EIDIdentity, err error)
	// Provision finds or opens the platform account of an e-ID identity and
	// links it, exactly as e-ID sign-in does (accounts.ProvisionForOperator).
	Provision func(ctx context.Context, identity *kerneleid.EIDIdentity) (userID string, err error)
}

// UseAdminInvites wires the e-ID rail. Without it only the root's own register
// can be made administrator.
func (h *Handlers) UseAdminInvites(rail AdminInviteRail) { h.invites = &rail }

// RootRoutes are the root's: who administers the organisation.
func (h *Handlers) RootRoutes(r chi.Router) {
	r.Route("/organisation/admins", func(or chi.Router) {
		or.Use(h.requireRoot)
		or.Get("/", h.HandleListAdmins)
		or.Post("/", h.HandleMakeAdmin)
		or.Get("/invitations/{session}", h.HandleAdminInvitation)
		or.Delete("/{user}", h.HandleRemoveAdmin)
	})
}

// requireRoot lets through the member holding the organisation's root role.
func (h *Handlers) requireRoot(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		claims, ok := auth.RequireUser(w, r)
		if !ok {
			return
		}
		tenantID, ok := nexus.RequireWorkspace(w, r)
		if !ok {
			return
		}
		var root bool
		if err := h.db.QueryRow(r.Context(), `
			SELECT EXISTS (SELECT 1 FROM workspace.memberships m
			                 JOIN workspace.membership_roles mr ON mr.membership_id = m.id
			                 JOIN workspace.roles ro ON ro.id = mr.role_id AND ro.tenant_id = m.tenant_id
			                WHERE m.tenant_id = $1 AND m.user_id = $2 AND m.active AND ro.code = $3)`,
			tenantID, claims.UserID, nexus.RoleRoot).Scan(&root); err != nil {
			httpx.Error(w, http.StatusInternalServerError, "could not read the caller's roles")
			return
		}
		if !root {
			httpx.Error(w, http.StatusForbidden, "forbidden: only the organisation's root may do this")
			return
		}
		next.ServeHTTP(w, r)
	})
}

type orgAdmin struct {
	UserID string `json:"user_id"`
	Name   string `json:"name"`
	Email  string `json:"email"`
	IsRoot bool   `json:"is_root"`
}

// HandleListAdmins: GET /organisation/admins → {"admins":[{user_id,name,email,is_root}]}.
func (h *Handlers) HandleListAdmins(w http.ResponseWriter, r *http.Request) {
	tenantID, _ := nexus.WorkspaceID(r.Context())
	rows, err := h.db.Query(r.Context(), `
		SELECT u.id::text, u.name, u.email,
		       EXISTS (SELECT 1 FROM workspace.membership_roles x JOIN workspace.roles xr ON xr.id = x.role_id
		                WHERE x.membership_id = m.id AND xr.code = $2)
		  FROM workspace.memberships m
		  JOIN registry.users u ON u.id = m.user_id
		  JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		  JOIN workspace.roles ro ON ro.id = mr.role_id AND ro.tenant_id = m.tenant_id AND ro.code = 'admin'
		 WHERE m.tenant_id = $1 AND m.active
		 ORDER BY u.name, u.email`, tenantID, nexus.RoleRoot)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "failed to load administrators")
		return
	}
	admins, err := pgx.CollectRows(rows, pgx.RowToStructByPos[orgAdmin])
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "failed to read administrators")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"admins": admins})
}

// HandleMakeAdmin: POST /organisation/admins {"reg_number": "УБ90010111"}.
//
// The root's own register: 200 {"state":"completed","user_id"}. Anybody
// else's: 202 {"state":"pending","session_id","verification_code",
// "expires_at"} and the person approves on their phone; the screen then polls
// HandleAdminInvitation.
func (h *Handlers) HandleMakeAdmin(w http.ResponseWriter, r *http.Request) {
	tenantID, _ := nexus.WorkspaceID(r.Context())
	claims, _ := auth.UserFromContext(r.Context())
	var req struct {
		RegNumber string `json:"reg_number"`
	}
	if httpx.DecodeLimited(r, &req, 1<<12) != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid payload")
		return
	}
	reg := foldRegNumber(req.RegNumber)
	if !regNumberPattern.MatchString(reg) {
		httpx.Error(w, http.StatusBadRequest, "a register number is two Cyrillic letters and eight digits")
		return
	}

	var own string
	if err := h.db.QueryRow(r.Context(),
		// Through the function the rest of the platform reads one's own e-ID by: the session's role
		// cannot read registry.user_eid_identities itself.
		`SELECT COALESCE(reg_number, '') FROM registry.own_eid_identity($1::uuid)`,
		claims.UserID).Scan(&own); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusInternalServerError, "could not read the caller's e-ID")
		return
	}
	if own != "" && foldRegNumber(own) == reg {
		if err := h.grantAdmin(r, tenantID, claims.UserID, claims.UserID, "root.self"); err != nil {
			h.grantFailed(w, err, tenantID)
			return
		}
		httpx.JSON(w, http.StatusOK, map[string]string{"state": "completed", "user_id": claims.UserID})
		return
	}

	if h.invites == nil || h.invites.Start == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "e-ID is not configured on this deployment")
		return
	}
	var organisation string
	if err := h.db.QueryRow(r.Context(), `SELECT name FROM registry.tenants WHERE id = $1`, tenantID).Scan(&organisation); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not read the organisation")
		return
	}
	started, err := h.invites.Start(r.Context(), reg, config.BrandName()+": "+organisation+" байгууллагын админ болох урилга")
	if err != nil || started == nil {
		slog.Error("access: could not start an admin invitation", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusBadGateway, "the e-ID request could not be started")
		return
	}
	if _, err := h.db.Exec(r.Context(),
		`INSERT INTO workspace.admin_invitations (session_id, tenant_id, reg_number, invited_by) VALUES ($1, $2, $3, $4)`,
		started.SessionID, tenantID, reg, claims.UserID); err != nil {
		slog.Error("access: could not record an admin invitation", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not record the invitation")
		return
	}
	httpx.JSON(w, http.StatusAccepted, map[string]string{
		"state": "pending", "session_id": started.SessionID,
		"verification_code": started.VerificationCode, "expires_at": started.ExpiresAt,
	})
}

// HandleAdminInvitation: GET /organisation/admins/invitations/{session}.
//
// {"state":"pending"} while the person has not answered; {"state":"completed",
// "user_id","name"} once they approved and were made administrator;
// {"state":"expired"|"refused"} when e-ID says so. 409 when somebody other than
// the invited register approved; 404 for a session this organisation did not
// start.
func (h *Handlers) HandleAdminInvitation(w http.ResponseWriter, r *http.Request) {
	tenantID, _ := nexus.WorkspaceID(r.Context())
	claims, _ := auth.UserFromContext(r.Context())
	sessionID := chi.URLParam(r, "session")
	var reg, done string
	err := h.db.QueryRow(r.Context(),
		`SELECT reg_number, COALESCE(user_id::text, '') FROM workspace.admin_invitations WHERE session_id = $1 AND tenant_id = $2`,
		sessionID, tenantID).Scan(&reg, &done)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusNotFound, "no such invitation")
		return
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not read the invitation")
		return
	}
	if done != "" {
		httpx.JSON(w, http.StatusOK, map[string]string{"state": "completed", "user_id": done})
		return
	}
	if h.invites == nil || h.invites.Poll == nil || h.invites.Provision == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "e-ID is not configured on this deployment")
		return
	}
	state, identity, err := h.invites.Poll(r.Context(), sessionID)
	if err != nil {
		slog.Error("access: could not poll an admin invitation", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusBadGateway, "could not ask e-ID")
		return
	}
	switch {
	case strings.EqualFold(state, "COMPLETE") && identity != nil:
	case strings.EqualFold(state, "RUNNING") || strings.EqualFold(state, "COMPLETE"):
		httpx.JSON(w, http.StatusOK, map[string]string{"state": "pending"})
		return
	default:
		httpx.JSON(w, http.StatusOK, map[string]string{"state": strings.ToLower(state)})
		return
	}
	if foldRegNumber(identity.RegNumber) != reg {
		httpx.Error(w, http.StatusConflict, "the person who approved is not the one invited")
		return
	}
	// The person's account is the platform's, not this organisation's: provisioned off the session's
	// tenant binding, as the console does it (a tenant-bound connection cannot read e-ID identities).
	pctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	userID, err := h.invites.Provision(pctx, identity)
	if err != nil {
		slog.Error("access: could not provision an invited admin", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not open the person's account")
		return
	}
	if err := h.grantAdmin(r, tenantID, userID, claims.UserID, "root.invite", func(tx pgx.Tx) error {
		_, err := tx.Exec(r.Context(),
			`UPDATE workspace.admin_invitations SET completed_at = now(), user_id = $3 WHERE session_id = $1 AND tenant_id = $2`,
			sessionID, tenantID, userID)
		return err
	}); err != nil {
		h.grantFailed(w, err, tenantID)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{
		"state": "completed", "user_id": userID, "name": strings.TrimSpace(identity.LastName + " " + identity.FirstName),
	})
}

// HandleRemoveAdmin: DELETE /organisation/admins/{user} → {"status":"removed"}.
// Takes the administrator role only; root stays where it is.
func (h *Handlers) HandleRemoveAdmin(w http.ResponseWriter, r *http.Request) {
	tenantID, _ := nexus.WorkspaceID(r.Context())
	claims, _ := auth.UserFromContext(r.Context())
	userID := chi.URLParam(r, "user")
	var removed bool
	err := h.inAccessChange(r, func(tx pgx.Tx) error {
		tag, err := tx.Exec(r.Context(), `
			DELETE FROM workspace.membership_roles mr
			 USING workspace.memberships m, workspace.roles ro
			 WHERE mr.membership_id = m.id AND mr.role_id = ro.id
			   AND m.tenant_id = $1 AND m.user_id::text = $2 AND ro.tenant_id = $1 AND ro.code = 'admin'`,
			tenantID, userID)
		if err != nil {
			return fmt.Errorf("remove the administrator role: %w", err)
		}
		if removed = tag.RowsAffected() > 0; !removed {
			return nil
		}
		return writeAccessChange(r.Context(), tx, tenantID, claims.UserID, "root.admin.remove", "user", userID, []string{"admin"}, nil)
	})
	if err != nil {
		slog.Error("access: could not remove an administrator", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "failed to remove the administrator")
		return
	}
	if !removed {
		httpx.Error(w, http.StatusNotFound, "that person is not an administrator here")
		return
	}
	h.afterAccessChange(r, claims.UserID, "root.admin.remove", "user", userID)
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "removed"})
}

// grantAdmin makes userID a member (if they are not) and an administrator.
// also runs inside the same transaction.
func (h *Handlers) grantAdmin(r *http.Request, tenantID, userID, actor, action string, also ...func(pgx.Tx) error) error {
	ctx := r.Context()
	err := h.inAccessChange(r, func(tx pgx.Tx) error {
		var member, active bool
		if err := tx.QueryRow(ctx,
			`SELECT true, active FROM workspace.memberships WHERE tenant_id = $1 AND user_id = $2`,
			tenantID, userID).Scan(&member, &active); err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("read the membership: %w", err)
		}
		if !member || !active {
			if err := h.authn.CheckUserQuota(ctx, tx, tenantID); err != nil {
				return err
			}
		}
		if !member {
			if _, err := tx.Exec(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2)`, tenantID, userID); err != nil {
				return fmt.Errorf("add the member: %w", err)
			}
		} else if !active {
			if _, err := tx.Exec(ctx,
				`UPDATE workspace.memberships SET active = TRUE, deactivated_at = NULL WHERE tenant_id = $1 AND user_id = $2`,
				tenantID, userID); err != nil {
				return fmt.Errorf("reactivate the member: %w", err)
			}
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO workspace.membership_roles (membership_id, role_id)
			SELECT m.id, ro.id FROM workspace.memberships m
			  JOIN workspace.roles ro ON ro.tenant_id = m.tenant_id AND ro.code = 'admin'
			 WHERE m.tenant_id = $1 AND m.user_id = $2
			ON CONFLICT DO NOTHING`, tenantID, userID); err != nil {
			return fmt.Errorf("grant the administrator role: %w", err)
		}
		for _, fn := range also {
			if err := fn(tx); err != nil {
				return err
			}
		}
		return writeAccessChange(ctx, tx, tenantID, actor, action, "user", userID, nil, []string{"admin"})
	})
	if err != nil {
		return err
	}
	h.afterAccessChange(r, actor, action, "user", userID)
	return nil
}

func (h *Handlers) grantFailed(w http.ResponseWriter, err error, tenantID string) {
	if errors.Is(err, auth.ErrQuotaExceeded) {
		httpx.Error(w, http.StatusConflict, err.Error())
		return
	}
	slog.Error("access: could not make an administrator", "error", err, "tenant_id", tenantID)
	httpx.Error(w, http.StatusInternalServerError, "failed to make the administrator")
}

var regNumberPattern = regexp.MustCompile(`^[А-ЯЁӨҮ]{2}[0-9]{8}$`)

// latinLookalikes are the Latin capitals a register number is often typed
// with in place of the Cyrillic letter they look like.
var latinLookalikes = strings.NewReplacer(
	"A", "А", "B", "В", "C", "С", "E", "Е", "H", "Н", "K", "К", "M", "М",
	"O", "О", "P", "Р", "T", "Т", "X", "Х", "Y", "У",
)

// foldRegNumber is a register number as compared: trimmed, upper case, Latin
// lookalikes read as the Cyrillic letters they stand for.
func foldRegNumber(s string) string {
	return latinLookalikes.Replace(strings.ToUpper(strings.TrimSpace(s)))
}
