/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The organisation's own dashboard: the front page of the built-in
 * Organisation profile app, the way /cp/profile is the operator's.
 *
 * Counts are any member's — they are on the sidebar already, one way or
 * another. The trail is the administrator's: it is every member's actions in
 * this organisation, not the caller's own, and that is a thing an
 * administrator reads and a member does not.
 */

package profile

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

type TenantActivity struct {
	ID         string         `json:"id"`
	Action     string         `json:"action"`
	TargetType string         `json:"target_type"`
	TargetID   string         `json:"target_id"`
	Details    map[string]any `json:"details"`
	CreatedAt  time.Time      `json:"created_at"`
	// User is the member's name, or their id when the account is gone —
	// the audit row keeps the id on purpose (migration 00043).
	User string `json:"user"`
}

type TenantDashboard struct {
	Members          int `json:"members"`
	Apps             int `json:"apps"`
	ActionsLast7Days int `json:"actions_last_7_days"`
	// Activity is the organisation's last twenty audit rows, for an
	// administrator; empty for everybody else, and CanReadActivity says which.
	CanReadActivity bool             `json:"can_read_activity"`
	Activity        []TenantActivity `json:"activity"`
}

func (h *Handlers) HandleTenantDashboard(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	dashboard, err := h.buildTenantDashboard(r.Context(), tenantID, claims.IsAdmin)
	if err != nil {
		slog.Error("could not read the organisation dashboard", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not load the dashboard")
		return
	}
	httpx.JSON(w, http.StatusOK, dashboard)
}

func (h *Handlers) buildTenantDashboard(ctx context.Context, tenantID string, admin bool) (TenantDashboard, error) {
	out := TenantDashboard{CanReadActivity: admin, Activity: []TenantActivity{}}
	if err := h.db.QueryRow(ctx,
		`SELECT (SELECT COUNT(*) FROM workspace.memberships WHERE tenant_id = $1),
		        (SELECT COUNT(*) FROM workspace.app_installations WHERE tenant_id = $1 AND enabled),
		        (SELECT COUNT(*) FROM workspace.audit_events
		          WHERE tenant_id = $1 AND created_at > NOW() - INTERVAL '7 days')`,
		tenantID).Scan(&out.Members, &out.Apps, &out.ActionsLast7Days); err != nil {
		return TenantDashboard{}, err
	}
	if !admin {
		return out, nil
	}

	rows, err := h.db.Query(ctx,
		`SELECT a.id::text, a.action, a.resource, a.details, a.created_at, COALESCE(u.name, a.user_id, '')
		   FROM workspace.audit_events a
		   LEFT JOIN registry.users u ON u.id::text = a.user_id
		  WHERE a.tenant_id = $1
		  ORDER BY a.created_at DESC
		  LIMIT 20`, tenantID)
	if err != nil {
		return TenantDashboard{}, err
	}
	defer rows.Close()
	for rows.Next() {
		var entry TenantActivity
		var raw []byte
		if err := rows.Scan(&entry.ID, &entry.Action, &entry.TargetType, &raw, &entry.CreatedAt, &entry.User); err != nil {
			return TenantDashboard{}, err
		}
		_ = json.Unmarshal(raw, &entry.Details)
		out.Activity = append(out.Activity, entry)
	}
	return out, rows.Err()
}
