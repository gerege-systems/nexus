/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * An organisation's administrator inviting a person by register number.
 *
 * On a private platform an organisation could not add somebody who had never
 * signed in: the person's first e-ID sign-in is refused at provisioning, and
 * the only way round it was a console operator's pre-registration. This is the
 * same pre-registration, filed by the organisation for itself and carrying the
 * organisation and the role: the person's first e-ID sign-in whose register
 * number matches an open invitation opens the account in any access mode — the
 * invitation is the authorisation — and the membership here
 * (accounts/invitations.go accepts it, on the sign-in's platform path).
 *
 * Writing an invitation and revoking one are this organisation's session's
 * acts, under its tenant_isolation; nothing here crosses an organisation.
 */

package access

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// invitationLifetimeDays is how long an invitation waits for its person's
// first sign-in. Inviting the same register number again renews it.
const invitationLifetimeDays = 14

// maxInvitationsPerHour is an organisation's budget of invitations, counted
// in the database so that it holds across replicas and restarts. Per
// organisation, not per address: the act lands on a person who has not agreed
// to anything yet, and an administrator (or a stolen administrator session)
// filing hundreds of register numbers is the thing to slow down.
const maxInvitationsPerHour = 30

// inviteLockSQL serialises one organisation's invitations until the
// transaction ends, so that two requests cannot both count 29.
const inviteLockSQL = `SELECT pg_advisory_xact_lock(hashtextextended('access.invitations:' || $1::uuid::text, 0))`

// openInvitation is an invitation neither answered nor revoked.
const openInvitation = `i.revoked_at IS NULL AND i.accepted_at IS NULL AND i.declined_at IS NULL`

// maxInvitationRows bounds the staff screen's list of open invitations.
const maxInvitationRows = 200

// maxInvitationName is the column's length (00212).
const maxInvitationName = 255

type memberInvitation struct {
	ID string `json:"id"`
	// RegNumber is masked: the administrator typed it, the screen only needs
	// to tell two invitations apart.
	RegNumber string    `json:"reg_number"`
	Name      string    `json:"name"`
	RoleID    string    `json:"role_id"`
	RoleName  string    `json:"role_name"`
	CreatedAt time.Time `json:"created_at"`
	ExpiresAt time.Time `json:"expires_at"`
}

// maskRegNumber keeps the two letters and the last two digits.
func maskRegNumber(reg string) string {
	runes := []rune(reg)
	if len(runes) < 4 {
		return strings.Repeat("*", len(runes))
	}
	return string(runes[:2]) + strings.Repeat("*", len(runes)-4) + string(runes[len(runes)-2:])
}

// HandleListInvitations: GET /admin/access/invitations → {"invitations":[…]},
// the pending ones (open and not expired). Reading the list is the touch that
// clears the register number from this organisation's expired invitations:
// nothing can match them any more.
func (h *Handlers) HandleListInvitations(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	if _, err := h.db.Exec(r.Context(), `
		UPDATE workspace.member_invitations i SET reg_number = NULL
		 WHERE i.tenant_id = $1 AND `+openInvitation+` AND i.expires_at <= now() AND i.reg_number IS NOT NULL`,
		tenantID); err != nil {
		httpx.ServerError(w, r, err, "failed to clear the expired invitations")
		return
	}
	rows, err := h.db.Query(r.Context(), `
		SELECT i.id::text, i.reg_number, i.name, COALESCE(i.role_id::text, ''), COALESCE(ro.name, ''),
		       i.created_at, i.expires_at
		  FROM workspace.member_invitations i
		  LEFT JOIN workspace.roles ro ON ro.id = i.role_id AND ro.tenant_id = i.tenant_id
		 WHERE i.tenant_id = $1 AND `+openInvitation+` AND i.expires_at > now() AND i.reg_number IS NOT NULL
		 ORDER BY i.created_at DESC
		 LIMIT $2`, tenantID, maxInvitationRows)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to load the invitations")
		return
	}
	invitations, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (memberInvitation, error) {
		var v memberInvitation
		err := row.Scan(&v.ID, &v.RegNumber, &v.Name, &v.RoleID, &v.RoleName, &v.CreatedAt, &v.ExpiresAt)
		v.RegNumber = maskRegNumber(v.RegNumber)
		return v, err
	})
	if err != nil {
		httpx.ServerError(w, r, err, "failed to read the invitations")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"invitations": invitations})
}

// errInvitationRefused is a request this organisation may not make, with the
// reason the administrator reads.
type errInvitationRefused struct {
	status int
	msg    string
}

func (e errInvitationRefused) Error() string { return e.msg }

// HandleInvite: POST /admin/access/invitations {"reg_number","name","role_id"?}
// → 201 {"id","expires_at"}. Inviting a register number with an open
// invitation here renews it (new name, role and expiry).
//
// The role is optional and is one of this organisation's active roles; the
// administrator and root roles are not handed out this way — the root names
// administrators by e-ID (root_admins.go), and root is the founder's.
func (h *Handlers) HandleInvite(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var req struct {
		RegNumber string `json:"reg_number"`
		Name      string `json:"name"`
		RoleID    string `json:"role_id"`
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
	name := strings.TrimSpace(req.Name)
	if name == "" || utf8.RuneCountInString(name) > maxInvitationName {
		httpx.Error(w, http.StatusBadRequest, "a name of at most 255 characters is required")
		return
	}
	roleID := strings.TrimSpace(req.RoleID)
	if roleID != "" {
		if _, err := uuid.Parse(roleID); err != nil {
			httpx.Error(w, http.StatusBadRequest, "no such role in this organisation")
			return
		}
	}
	var id string
	var expiresAt time.Time
	var retryAfter int
	err := h.inAccessChange(r, func(tx pgx.Tx) error {
		ctx := r.Context()
		// A personal workspace is one person by construction; only an
		// organisation has members to invite.
		var kind string
		if err := tx.QueryRow(ctx, `SELECT kind FROM registry.tenants WHERE id = $1`, tenantID).Scan(&kind); err != nil {
			return err
		}
		if kind != "organisation" {
			return errInvitationRefused{http.StatusForbidden, "only an organisation invites members"}
		}
		if _, err := tx.Exec(ctx, inviteLockSQL, tenantID); err != nil {
			return err
		}
		// How many this hour, and in how many seconds the oldest of them
		// leaves the hour: what a refused administrator is told to wait.
		var lastHour int
		if err := tx.QueryRow(ctx, `
			SELECT count(*), COALESCE(ceil(EXTRACT(EPOCH FROM min(created_at) + interval '1 hour' - now()))::int, 0)
			  FROM workspace.member_invitations WHERE tenant_id = $1 AND created_at > now() - interval '1 hour'`,
			tenantID).Scan(&lastHour, &retryAfter); err != nil {
			return err
		}
		if lastHour >= maxInvitationsPerHour {
			return errInvitationRefused{http.StatusTooManyRequests, "too many invitations from this organisation; try again later"}
		}
		var role *string
		if roleID != "" {
			var code string
			err := tx.QueryRow(ctx,
				`SELECT code FROM workspace.roles WHERE id = $1::uuid AND tenant_id = $2 AND active`,
				roleID, tenantID).Scan(&code)
			if errors.Is(err, pgx.ErrNoRows) {
				return errInvitationRefused{http.StatusBadRequest, "no such role in this organisation"}
			}
			if err != nil {
				return err
			}
			if code == "admin" || code == nexus.RoleRoot {
				return errInvitationRefused{http.StatusForbidden, "the administrator role is given by the organisation's root"}
			}
			role = &roleID
		}
		if err := tx.QueryRow(ctx, `
			INSERT INTO workspace.member_invitations (tenant_id, reg_number, name, role_id, invited_by, expires_at)
			VALUES ($1, $2, $3, $4::uuid, $5::uuid, now() + make_interval(days => $6::int))
			ON CONFLICT (tenant_id, reg_number) WHERE revoked_at IS NULL AND accepted_at IS NULL AND declined_at IS NULL
			DO UPDATE SET name = EXCLUDED.name, role_id = EXCLUDED.role_id, invited_by = EXCLUDED.invited_by,
			              created_at = now(), expires_at = EXCLUDED.expires_at
			RETURNING id::text, expires_at`,
			tenantID, reg, name, role, claims.UserID, invitationLifetimeDays).Scan(&id, &expiresAt); err != nil {
			return err
		}
		// The register number stays out of the trail: it is the person's, and
		// the audit details reach the log.
		after := map[string]any{"role_id": roleID, "expires_at": expiresAt}
		return writeAccessChange(ctx, tx, tenantID, claims.UserID, "invitation.create", "invitation", id, nil, after)
	})
	var refused errInvitationRefused
	if errors.As(err, &refused) {
		if refused.status == http.StatusTooManyRequests {
			w.Header().Set("Retry-After", strconv.Itoa(max(retryAfter, 1)))
		}
		httpx.Error(w, refused.status, refused.msg)
		return
	}
	if err != nil {
		httpx.ServerError(w, r, err, "failed to record the invitation")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"id": id, "expires_at": expiresAt})
}

// HandleRevokeInvitation: DELETE /admin/access/invitations/{id} →
// {"status":"revoked"}. 404 for an invitation this organisation does not hold
// open — another organisation's included, which this session cannot see.
func (h *Handlers) HandleRevokeInvitation(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if _, err := uuid.Parse(id); err != nil {
		httpx.Error(w, http.StatusNotFound, "no such invitation")
		return
	}
	var revoked bool
	err := h.inAccessChange(r, func(tx pgx.Tx) error {
		tag, err := tx.Exec(r.Context(), `
			UPDATE workspace.member_invitations i SET revoked_at = now(), revoked_by = $3::uuid, reg_number = NULL
			 WHERE i.id = $1::uuid AND i.tenant_id = $2 AND `+openInvitation,
			id, tenantID, claims.UserID)
		if err != nil {
			return err
		}
		if revoked = tag.RowsAffected() == 1; !revoked {
			return nil
		}
		return writeAccessChange(r.Context(), tx, tenantID, claims.UserID, "invitation.revoke", "invitation", id, nil, nil)
	})
	if err != nil {
		httpx.ServerError(w, r, err, "failed to revoke the invitation")
		return
	}
	if !revoked {
		httpx.Error(w, http.StatusNotFound, "no such invitation")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "revoked"})
}
