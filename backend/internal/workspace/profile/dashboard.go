/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A person's own dashboard, on the tenant plane.
 *
 * The console has had this screen for its operators since MyActivity: the
 * account, when it last signed in, whether e-ID can get it in next time, and
 * its own last twenty audit rows. A tenant's member is a person with the same
 * questions about the same kind of account, so the logic is the same — the
 * account, the sign-in, the e-ID link, the trail — read from this plane's own
 * tables rather than the console's.
 *
 * The one difference that matters: the console's audit trail belongs to the
 * operator alone, so MyActivity filters by operator_id and nothing else. Here
 * the audit trail belongs to an organisation first and a person second, so the
 * query filters by both — the caller's own rows, and only the ones in the
 * workspace they are currently standing in.
 */

package profile

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/jackc/pgx/v5"
)

// DashboardAccount is who the dashboard is for.
type DashboardAccount struct {
	ID            string    `json:"id"`
	Name          string    `json:"name"`
	Email         string    `json:"email"`
	CreatedAt     time.Time `json:"created_at"`
	WorkspaceKind string    `json:"workspace_kind"`
}

// DashboardActivity is one line of the caller's own trail in this workspace.
//
// TargetID is best-effort: audit_events names what kind of thing an act was
// about in its resource column, which is all MyActivity's target_type is
// either, but not every call site also records which one under a key this
// reader can be sure of. "resource_id" is the one enough of them share
// (access.handlers.go's grant/revoke) to be worth surfacing; the rest leave it
// blank rather than have this screen guess at a shape it does not know.
type DashboardActivity struct {
	ID         string         `json:"id"`
	Action     string         `json:"action"`
	TargetType string         `json:"target_type"`
	TargetID   string         `json:"target_id"`
	Details    map[string]any `json:"details"`
	CreatedAt  time.Time      `json:"created_at"`
}

// Dashboard is the whole screen in one response.
type Dashboard struct {
	Account          DashboardAccount `json:"account"`
	LastLoginAt      *time.Time       `json:"last_login_at"`
	EIDLinked        bool             `json:"eid_linked"`
	ActionsLast7Days int              `json:"actions_last_7_days"`
	// ActionsByMonth is the same rows per calendar month, the last six, this month last.
	ActionsByMonth []int               `json:"actions_by_month"`
	Activity       []DashboardActivity `json:"activity"`
}

// HandleDashboard answers the caller's own dashboard for the workspace they
// are currently standing in.
func (h *Handlers) HandleDashboard(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	ctx := r.Context()

	dashboard, err := h.buildDashboard(ctx, claims)
	if err != nil {
		slog.Error("could not read the profile dashboard", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "could not load the dashboard")
		return
	}
	httpx.JSON(w, http.StatusOK, dashboard)
}

func (h *Handlers) buildDashboard(ctx context.Context, claims auth.UserClaims) (Dashboard, error) {
	account := DashboardAccount{ID: claims.UserID, WorkspaceKind: auth.WorkspaceKindNone}
	if err := h.db.QueryRow(ctx,
		`SELECT name, email, created_at FROM registry.users WHERE id = $1`, claims.UserID).
		Scan(&account.Name, &account.Email, &account.CreatedAt); err != nil {
		return Dashboard{}, err
	}
	if claims.WorkspaceID != "" {
		// Best-effort: a tenant row that has vanished under the caller leaves
		// the kind at its zero value rather than failing the whole screen.
		_ = h.db.QueryRow(ctx, `SELECT kind FROM registry.tenants WHERE id = $1`,
			claims.WorkspaceID).Scan(&account.WorkspaceKind)
	}

	var lastLoginAt *time.Time
	if err := h.db.QueryRow(ctx,
		`SELECT MAX(created_at) FROM workspace.sessions WHERE user_id = $1`, claims.UserID).
		Scan(&lastLoginAt); err != nil {
		return Dashboard{}, err
	}

	var eidLinked bool
	if err := h.db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM registry.user_eid_identities WHERE user_id = $1)`,
		claims.UserID).Scan(&eidLinked); err != nil {
		return Dashboard{}, err
	}

	// The caller's own rows in the workspace they are currently standing in —
	// not every workspace they belong to, and not another member's rows in
	// this one. Explicit in the WHERE clause rather than left to row-level
	// security alone, the way the rest of this plane's queries are: RLS is the
	// backstop, this is the statement a reviewer can read on its own.
	rows, err := h.db.Query(ctx,
		`SELECT id::text, action, resource, details, created_at
		   FROM workspace.audit_events
		  WHERE tenant_id IS NOT DISTINCT FROM NULLIF($1, '')::uuid AND user_id = $2
		  ORDER BY created_at DESC
		  LIMIT 20`, claims.WorkspaceID, claims.UserID)
	if err != nil {
		return Dashboard{}, err
	}
	activity, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (DashboardActivity, error) {
		var entry DashboardActivity
		var raw []byte
		if err := row.Scan(&entry.ID, &entry.Action, &entry.TargetType, &raw, &entry.CreatedAt); err != nil {
			return entry, err
		}
		_ = json.Unmarshal(raw, &entry.Details)
		if id, ok := entry.Details["resource_id"].(string); ok {
			entry.TargetID = id
		}
		return entry, nil
	})
	if err != nil {
		return Dashboard{}, err
	}

	var last7Days int
	if err := h.db.QueryRow(ctx,
		`SELECT count(*) FROM workspace.audit_events
		  WHERE tenant_id IS NOT DISTINCT FROM NULLIF($1, '')::uuid AND user_id = $2
		    AND created_at > now() - interval '7 days'`,
		claims.WorkspaceID, claims.UserID).Scan(&last7Days); err != nil {
		return Dashboard{}, err
	}
	byMonth, err := h.actionsByMonth(ctx, claims.WorkspaceID, claims.UserID)
	if err != nil {
		return Dashboard{}, err
	}

	return Dashboard{
		ActionsByMonth:   byMonth,
		Account:          account,
		LastLoginAt:      lastLoginAt,
		EIDLinked:        eidLinked,
		ActionsLast7Days: last7Days,
		Activity:         activity,
	}, nil
}
