/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/profile
 */

package profile

import (
	"context"
	"testing"
)

// No quota row reads as no limits; a row's limits and this month's use come back, and only
// this organisation's.
func TestTheTenantPlan(t *testing.T) {
	f := newProfileFixture(t)
	ctx := context.Background()
	h := &Handlers{db: f.pool}

	plan, err := h.tenantPlan(ctx, f.tenantID)
	if err != nil {
		t.Fatal(err)
	}
	for _, l := range plan.Limits {
		if l.Max != nil {
			t.Errorf("%s: limit %d with no quota row; want none", l.Metric, *l.Max)
		}
	}
	if plan.Limits[0].Used != 1 {
		t.Errorf("users used = %d, want the fixture's one member", plan.Limits[0].Used)
	}

	if _, err := f.pool.Exec(ctx,
		`INSERT INTO registry.tenant_quotas (tenant_id, max_users, max_ai_calls_monthly, enforcement) VALUES ($1, 5, 100, 'hard')`,
		f.tenantID); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{f.tenantID, f.otherID} {
		if _, err := f.pool.Exec(ctx,
			`INSERT INTO registry.usage_events (tenant_id, day, metric, value) VALUES ($1, CURRENT_DATE, 'ai_calls', 7), ($1, CURRENT_DATE, 'actions', 3)`,
			id); err != nil {
			t.Fatal(err)
		}
	}
	plan, err = h.tenantPlan(ctx, f.tenantID)
	if err != nil {
		t.Fatal(err)
	}
	users, storage, ai := plan.Limits[0], plan.Limits[1], plan.Limits[2]
	if !plan.Hard || users.Max == nil || *users.Max != 5 || storage.Max != nil || ai.Max == nil || *ai.Max != 100 {
		t.Errorf("limits = %+v hard=%v", plan.Limits, plan.Hard)
	}
	if ai.Used != 7 || plan.ActionsThisMonth != 3 {
		t.Errorf("ai used %d, actions %d; want 7 and 3, this organisation's only", ai.Used, plan.ActionsThisMonth)
	}
}
