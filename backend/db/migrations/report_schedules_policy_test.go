/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package migrations_test

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// 00133: an organisation writes its schedules, not the scheduler's record of
// them.
//
// tenant_isolation (00045) keeps a session inside its own organisation's rows,
// and that is asserted here first. What it cannot do is keep the session off a
// column of its own row, and four of them are the platform's: last_run_at is
// the only guard against sending twice, last_status and last_error are what the
// console's failed-schedule panel reads, and created_by is the actor on every
// scheduled run's audit entry. 00133 grants the tenant role only the columns
// records_adapter.go writes.
//
// The session-less half — the scheduler claiming and recording a run as the
// login role through 00115's platform_path — is asserted last, so that a
// policy change which silently left the sweep with zero rows fails here too.
func TestAnOrganisationWritesItsSchedulesButNotTheSchedulersRecord(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	pool, err := pgxpool.New(context.Background(), dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	ctx := context.Background()

	// One transaction, rolled back: this runs against the database every other
	// package's tests share.
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	stamp := time.Now().UnixNano()
	newTenant := func(label string) string {
		t.Helper()
		var id string
		if err := tx.QueryRow(ctx,
			`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
			fmt.Sprintf("schedule-%s-%d", label, stamp)).Scan(&id); err != nil {
			t.Fatalf("set up: %v", err)
		}
		return id
	}
	owner, other := newTenant("owner"), newTenant("other")

	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatalf("become the tenant role: %v", err)
	}
	bind := func(tenantID string) {
		t.Helper()
		if _, err := tx.Exec(ctx,
			`SELECT set_config('app.current_tenant', $1, true), set_config('app.allowed_tenants', '', true)`,
			tenantID); err != nil {
			t.Fatalf("bind: %v", err)
		}
	}
	// A refused statement aborts the transaction, so each attempt that is meant
	// to fail runs inside its own savepoint. Both refusals are 42501; the
	// message is what tells a policy from a missing column privilege.
	refused := func(what, because, sql string, args ...any) {
		t.Helper()
		if _, err := tx.Exec(ctx, `SAVEPOINT attempt`); err != nil {
			t.Fatal(err)
		}
		_, err := tx.Exec(ctx, sql, args...)
		if _, rerr := tx.Exec(ctx, `ROLLBACK TO SAVEPOINT attempt`); rerr != nil {
			t.Fatal(rerr)
		}
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || pgErr.Code != "42501" || !strings.Contains(pgErr.Message, because) {
			t.Errorf("%s: want 42501 %q, got %v", what, because, err)
		}
	}
	affects := func(what string, want int64, sql string, args ...any) {
		t.Helper()
		tag, err := tx.Exec(ctx, sql, args...)
		if err != nil {
			t.Fatalf("%s: %v", what, err)
		}
		if tag.RowsAffected() != want {
			t.Errorf("%s: %d rows, want %d", what, tag.RowsAffected(), want)
		}
	}
	const byPolicy, byPrivilege = "row-level security", "permission denied"

	bind(owner)
	// The statement records_adapter.go's Create runs, column for column.
	var id string
	if err := tx.QueryRow(ctx, `
		INSERT INTO workspace.report_schedules
		    (tenant_id, report_key, name, params, cron, format, recipients, active, created_by)
		VALUES ($1::uuid, 'policy.probe', 'probe', '{}'::jsonb, '0 6 * * *', 'xlsx',
		        ARRAY['ops@example.test'], TRUE, NULL)
		RETURNING id::text`, owner).Scan(&id); err != nil {
		t.Fatalf("the organisation cannot create its own schedule, which is the whole screen: %v", err)
	}
	refused("a schedule naming another organisation", byPolicy, `
		INSERT INTO workspace.report_schedules (tenant_id, report_key, cron)
		VALUES ($1::uuid, 'policy.probe', '0 6 * * *')`, other)
	refused("a schedule created as already run", byPrivilege, `
		INSERT INTO workspace.report_schedules (tenant_id, report_key, cron, last_run_at, last_status)
		VALUES ($1::uuid, 'policy.probe', '0 6 * * *', now(), 'SENT')`, owner)

	// And the one records_adapter.go's Update runs.
	affects("the organisation edits its own schedule", 1, `
		UPDATE workspace.report_schedules
		   SET report_key = 'policy.probe', name = 'edited', params = '{}'::jsonb, cron = '0 7 * * *',
		       format = 'csv', recipients = ARRAY['ops@example.test'], active = FALSE, updated_at = NOW()
		 WHERE id = $1::uuid AND tenant_id = $2::uuid`, id, owner)
	refused("the organisation silences its schedule's claim", byPrivilege,
		`UPDATE workspace.report_schedules SET last_run_at = now() + interval '10 years' WHERE id = $1::uuid`, id)
	refused("the organisation hides a failed run", byPrivilege,
		`UPDATE workspace.report_schedules SET last_status = 'SENT', last_error = '' WHERE id = $1::uuid`, id)
	refused("the organisation re-attributes the schedule", byPrivilege,
		`UPDATE workspace.report_schedules SET created_by = NULL WHERE id = $1::uuid`, id)
	refused("the organisation moves the schedule to another", byPrivilege,
		`UPDATE workspace.report_schedules SET tenant_id = $2::uuid WHERE id = $1::uuid`, id, other)

	bind(other)
	var seen int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM workspace.report_schedules WHERE id = $1::uuid`, id).Scan(&seen); err != nil {
		t.Fatal(err)
	}
	if seen != 0 {
		t.Error("another organisation can read the schedule and its recipients")
	}
	affects("another organisation edits the schedule", 0,
		`UPDATE workspace.report_schedules SET recipients = ARRAY['them@example.test'] WHERE id = $1::uuid`, id)
	affects("another organisation deletes the schedule", 0,
		`DELETE FROM workspace.report_schedules WHERE id = $1::uuid`, id)

	// The scheduler: no session, the login role, platform_path. Both of its
	// writes must land, across organisations, or schedules stop without an
	// error anywhere.
	if _, err := tx.Exec(ctx, `RESET ROLE`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_api`); err != nil {
		t.Fatalf("become the login role: %v", err)
	}
	if _, err := tx.Exec(ctx,
		`SELECT set_config('app.current_tenant', '', true), set_config('app.allowed_tenants', '', true)`); err != nil {
		t.Fatal(err)
	}
	affects("the scheduler claims the schedule", 1,
		`UPDATE workspace.report_schedules SET last_run_at = now(), updated_at = NOW() WHERE id = ANY($1::uuid[])`,
		[]string{id})
	affects("the scheduler records the run", 1,
		`UPDATE workspace.report_schedules SET last_status = 'SENT', last_error = '', updated_at = NOW() WHERE id = $1::uuid`, id)

	if _, err := tx.Exec(ctx, `RESET ROLE`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatal(err)
	}
	bind(owner)
	affects("the organisation deletes its own schedule", 1,
		`DELETE FROM workspace.report_schedules WHERE id = $1::uuid AND tenant_id = $2::uuid`, id, owner)
}
