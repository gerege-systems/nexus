/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The dashboard shows a caller their own trail in their own workspace, and
 * nothing that belongs to somebody else or to somewhere else. Two rows this
 * test does not want back prove that: one is another member's, in the same
 * tenant; the other is the caller's own, but in a different one.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/profile
 */

package profile

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestTheDashboardShowsOnlyTheCallersOwnRowsInTheirOwnWorkspace(t *testing.T) {
	f := newProfileFixture(t)
	ctx := context.Background()

	// A second member of the same tenant, whose actions must not show up on
	// the caller's dashboard.
	var otherUserID string
	if err := f.pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name)
		 VALUES ('prof-other-' || substr(gen_random_uuid()::text, 1, 8) || '@example.com', 'x', 'Colleague')
		 RETURNING id::text`).Scan(&otherUserID); err != nil {
		t.Fatalf("other user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = f.pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, otherUserID)
	})
	if _, err := f.pool.Exec(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2)`, f.tenantID, otherUserID); err != nil {
		t.Fatalf("other membership: %v", err)
	}

	insertEvent := func(tenantID, userID, action string) {
		t.Helper()
		if _, err := f.pool.Exec(ctx,
			`INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
			 VALUES ($1, $2, $3, 'test_resource', '{"resource_id":"abc123"}'::jsonb)`,
			tenantID, userID, action); err != nil {
			t.Fatalf("insert audit event: %v", err)
		}
	}
	t.Cleanup(func() {
		purgeAuditRows(f.pool, `DELETE FROM workspace.audit_events WHERE action LIKE 'test.dashboard.%'`)
	})

	// The caller's own act, in the workspace the dashboard will be read from.
	insertEvent(f.tenantID, f.userID, "test.dashboard.mine")
	// A colleague's act, same tenant: not the caller's.
	insertEvent(f.tenantID, otherUserID, "test.dashboard.colleague")
	// The caller's own act, but in the other tenant the fixture built:
	// not this workspace.
	insertEvent(f.otherID, f.userID, "test.dashboard.elsewhere")

	res := f.do(t, http.MethodGet, "/api/v1/profile/dashboard", "")
	if res.Code != http.StatusOK {
		t.Fatalf("dashboard answered %d: %s", res.Code, res.Body.String())
	}
	var got Dashboard
	if err := json.Unmarshal(res.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}

	if got.Account.ID != f.userID {
		t.Errorf("account id = %q, want %q", got.Account.ID, f.userID)
	}
	if len(got.Activity) != 1 {
		t.Fatalf("expected exactly the caller's one row in this workspace, got %d: %+v", len(got.Activity), got.Activity)
	}
	if got.Activity[0].Action != "test.dashboard.mine" {
		t.Errorf("activity[0].Action = %q, want %q", got.Activity[0].Action, "test.dashboard.mine")
	}
	if got.Activity[0].TargetType != "test_resource" {
		t.Errorf("activity[0].TargetType = %q, want %q", got.Activity[0].TargetType, "test_resource")
	}
	if got.Activity[0].TargetID != "abc123" {
		t.Errorf("activity[0].TargetID = %q, want %q", got.Activity[0].TargetID, "abc123")
	}
	if got.ActionsLast7Days != 1 {
		t.Errorf("actions_last_7_days = %d, want 1 (the colleague's and the other workspace's must not count)", got.ActionsLast7Days)
	}
	if got.EIDLinked {
		t.Errorf("eid_linked = true for an account with no linked identity")
	}
}

// A "home" user — signed in, member of no organisation — has their own
// audit rows recorded with a NULL tenant_id (audit.Record with audit.NoTenant).
// The dashboard's WHERE clause used to compare tenant_id = NULLIF($1, ”)::uuid,
// which is NULL = NULL for these callers and matches nothing under Postgres's
// three-valued logic. IS NOT DISTINCT FROM is what actually means "no
// workspace" on both sides.
func TestTheDashboardShowsAHomeUsersOwnRowsWithNoWorkspace(t *testing.T) {
	f := newProfileFixture(t)
	ctx := context.Background()

	var homeUserID string
	if err := f.pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name)
		 VALUES ('prof-home-' || substr(gen_random_uuid()::text, 1, 8) || '@example.com', 'x', 'Home User')
		 RETURNING id::text`).Scan(&homeUserID); err != nil {
		t.Fatalf("home user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = f.pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, homeUserID)
	})

	// Recorded the way audit.Record persists a NoTenant act: tenant_id NULL.
	if _, err := f.pool.Exec(ctx,
		`INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
		 VALUES (NULLIF($1, '')::uuid, $2, $3, 'test_resource', '{}'::jsonb)`,
		audit.NoTenant, homeUserID, "test.dashboard.home"); err != nil {
		t.Fatalf("insert home audit event: %v", err)
	}
	t.Cleanup(func() {
		purgeAuditRows(f.pool, `DELETE FROM workspace.audit_events WHERE action = 'test.dashboard.home'`)
	})

	got, err := New(f.pool, nil, nil).buildDashboard(ctx, auth.UserClaims{UserID: homeUserID, WorkspaceID: ""})
	if err != nil {
		t.Fatalf("buildDashboard: %v", err)
	}
	if len(got.Activity) != 1 {
		t.Fatalf("expected the home user's one NULL-tenant row, got %d: %+v", len(got.Activity), got.Activity)
	}
	if got.Activity[0].Action != "test.dashboard.home" {
		t.Errorf("activity[0].Action = %q, want %q", got.Activity[0].Action, "test.dashboard.home")
	}
	if got.ActionsLast7Days != 1 {
		t.Errorf("actions_last_7_days = %d, want 1", got.ActionsLast7Days)
	}
}

// purgeAuditRows is best-effort cleanup of this file's audit rows. 00117 makes
// audit_events refuse DELETE, so it steps outside the triggers for one
// transaction, which the superuser test connection may do.
func purgeAuditRows(pool *pgxpool.Pool, sql string) {
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		return
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SET LOCAL session_replication_role = replica`); err != nil {
		return
	}
	if _, err := tx.Exec(ctx, sql); err != nil {
		return
	}
	_ = tx.Commit(ctx)
}

// The board's chart: six months, oldest first, this month's rows in the last. The audit chain
// stamps created_at itself, so the rows can only be this month's.
func TestTheOrganisationDashboardCountsActionsByMonth(t *testing.T) {
	f := newProfileFixture(t)
	ctx := context.Background()
	for range 2 {
		if _, err := f.pool.Exec(ctx,
			`INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
			 VALUES ($1, $2, 'test.dashboard.month', 'test_resource', '{}'::jsonb)`,
			f.tenantID, f.userID); err != nil {
			t.Fatalf("insert audit event: %v", err)
		}
	}
	t.Cleanup(func() {
		purgeAuditRows(f.pool, `DELETE FROM workspace.audit_events WHERE action = 'test.dashboard.month'`)
	})

	got, err := (&Handlers{db: f.pool}).buildTenantDashboard(ctx, f.tenantID, false)
	if err != nil {
		t.Fatalf("dashboard: %v", err)
	}
	if len(got.ActionsByMonth) != 6 || got.ActionsByMonth[5] < 2 {
		t.Errorf("actions by month = %v, want six with this month's >= 2 last", got.ActionsByMonth)
	}
}
