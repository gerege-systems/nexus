/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The organisation's plan as its members see it: the limits the operator set
 * (registry.tenant_quotas, the console's CP-2) and where the organisation
 * stands against each, from the metering job's numbers (usage_events). Read
 * only. Paying is an app's business, not the core's: this says what the
 * organisation has, not what it costs.
 */

package profile

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/usage"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// PlanLimit is one limit: Max nil when there is none.
type PlanLimit struct {
	Metric string `json:"metric"`
	Max    *int   `json:"max"`
	Used   int64  `json:"used"`
}

// TenantPlan is GET /tenant/plan.
type TenantPlan struct {
	// Hard: a limit refuses past it; soft (false) logs and allows.
	Hard bool `json:"hard"`
	// Users now; storage at the last measurement; AI calls this month.
	Limits []PlanLimit `json:"limits"`
	// Actions this month, the platform's measure of use (usage.Actions).
	ActionsThisMonth int64 `json:"actions_this_month"`
}

// HandleTenantPlan answers any member: the limits are the organisation's, not a secret from it.
func (h *Handlers) HandleTenantPlan(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	plan, err := h.tenantPlan(r.Context(), tenantID)
	if err != nil {
		slog.Error("could not read the organisation's plan", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not load the plan")
		return
	}
	httpx.JSON(w, http.StatusOK, plan)
}

func (h *Handlers) tenantPlan(ctx context.Context, tenantID string) (TenantPlan, error) {
	var users, storage, ai *int
	var enforcement string
	var members, storageUsed, aiUsed, actions int64
	// No quota row is the ordinary case: an organisation nobody set a limit for has none.
	err := h.db.QueryRow(ctx,
		`SELECT q.max_users, q.max_storage_mb, q.max_ai_calls_monthly, COALESCE(q.enforcement, 'soft'),
		        (SELECT count(*) FROM workspace.memberships m WHERE m.tenant_id = t.id),
		        COALESCE((SELECT u.value FROM registry.usage_events u
		                   WHERE u.tenant_id = t.id AND u.metric = $2 ORDER BY u.day DESC LIMIT 1), 0),
		        COALESCE((SELECT sum(u.value) FROM registry.usage_events u
		                   WHERE u.tenant_id = t.id AND u.metric = $3
		                     AND u.day >= date_trunc('month', CURRENT_DATE)), 0)::bigint,
		        COALESCE((SELECT sum(u.value) FROM registry.usage_events u
		                   WHERE u.tenant_id = t.id AND u.metric = $4
		                     AND u.day >= date_trunc('month', CURRENT_DATE)), 0)::bigint
		   FROM registry.tenants t
		   LEFT JOIN registry.tenant_quotas q ON q.tenant_id = t.id
		  WHERE t.id = $1::uuid`,
		tenantID, usage.StorageMB, usage.AICalls, usage.Actions).
		Scan(&users, &storage, &ai, &enforcement, &members, &storageUsed, &aiUsed, &actions)
	if err != nil {
		return TenantPlan{}, err
	}
	return TenantPlan{
		Hard: enforcement == "hard",
		Limits: []PlanLimit{
			{Metric: "users", Max: users, Used: members},
			{Metric: usage.StorageMB, Max: storage, Used: storageUsed},
			{Metric: usage.AICalls, Max: ai, Used: aiUsed},
		},
		ActionsThisMonth: actions,
	}, nil
}
