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

// 00130: the grantor's consent is the database's rule, not only the handler's.
//
// A report grant lets one organisation read another's rows. It is meant to
// exist only after the data owner — the grantor — accepts a request the
// grantee made. Until 00130 the one FOR ALL policy let either party write any
// row it could see, so a session bound as the grantee could insert an
// accepted grant, or accept its own pending request, and the consolidated run
// would then read the grantor's data. The Go code never did; nothing below it
// stopped it.
//
// Asserted from gerege_nexus_tenant, the role every grant screen runs as:
// tenant_isolation (SELECT, both parties), report_grant_request (INSERT,
// grantee, pending only) and report_grant_answer (UPDATE, grantor anything,
// grantee only into a pending or revoked row).
func TestAGranteeCannotGrantItselfAnotherOrganisationsData(t *testing.T) {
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
			fmt.Sprintf("grant-%s-%d", label, stamp)).Scan(&id); err != nil {
			t.Fatalf("set up: %v", err)
		}
		return id
	}
	grantor, grantee, stranger := newTenant("owner"), newTenant("reader"), newTenant("stranger")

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
	// to fail runs inside its own savepoint.
	refused := func(what, sql string, args ...any) {
		t.Helper()
		if _, err := tx.Exec(ctx, `SAVEPOINT attempt`); err != nil {
			t.Fatal(err)
		}
		_, err := tx.Exec(ctx, sql, args...)
		if _, rerr := tx.Exec(ctx, `ROLLBACK TO SAVEPOINT attempt`); rerr != nil {
			t.Fatal(rerr)
		}
		var pgErr *pgconn.PgError
		// 42501 is also "permission denied for table"; the message is what
		// says the policy refused it rather than a missing grant.
		if !errors.As(err, &pgErr) || pgErr.Code != "42501" ||
			!strings.Contains(pgErr.Message, "row-level security") {
			t.Errorf("%s: want a row-level security refusal (42501), got %v", what, err)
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

	bind(grantee)
	refused("the grantee inserts an already accepted grant", `
		INSERT INTO workspace.report_grants (grantor_tenant_id, grantee_tenant_id, report_key, accepted_at)
		VALUES ($1::uuid, $2::uuid, 'policy.probe', now())`, grantor, grantee)

	var id string
	if err := tx.QueryRow(ctx, `
		INSERT INTO workspace.report_grants (grantor_tenant_id, grantee_tenant_id, report_key)
		VALUES ($1::uuid, $2::uuid, 'policy.probe') RETURNING id::text`, grantor, grantee).Scan(&id); err != nil {
		t.Fatalf("the grantee cannot make a request, which is the whole flow: %v", err)
	}
	refused("the grantee accepts its own request",
		`UPDATE workspace.report_grants SET accepted_at = now() WHERE id = $1::uuid`, id)

	bind(grantor)
	refused("the grantor pushes a grant nobody asked for", `
		INSERT INTO workspace.report_grants (grantor_tenant_id, grantee_tenant_id, report_key)
		VALUES ($1::uuid, $2::uuid, 'policy.probe.pushed')`, grantor, grantee)
	affects("the grantor accepts the request", 1,
		`UPDATE workspace.report_grants SET accepted_at = now() WHERE id = $1::uuid`, id)

	bind(stranger)
	affects("an organisation that is neither party sees the grant", 0,
		`UPDATE workspace.report_grants SET revoked_at = now() WHERE id = $1::uuid`, id)
	var seen int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM workspace.report_grants WHERE id = $1::uuid`, id).Scan(&seen); err != nil {
		t.Fatal(err)
	}
	if seen != 0 {
		t.Error("an organisation that is neither party can read the grant")
	}

	bind(grantee)
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM workspace.report_grants WHERE id = $1::uuid`, id).Scan(&seen); err != nil {
		t.Fatal(err)
	}
	if seen != 1 {
		t.Error("the grantee cannot see the grant it was given")
	}
	affects("the grantee withdraws from an accepted grant", 1,
		`UPDATE workspace.report_grants SET revoked_at = now() WHERE id = $1::uuid`, id)
	refused("the grantee reopens the grant it withdrew from",
		`UPDATE workspace.report_grants SET revoked_at = NULL WHERE id = $1::uuid`, id)
}
