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
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
)

// 00154: a session founds an organisation for its own person only, the
// founder becomes its root — and, since 00194, not its admin — and one
// register is opened once.
func TestFoundOrganisationMakesTheSessionsPersonItsRoot(t *testing.T) {
	pool := schemaPool(t)
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	me, stranger := twoPeople(t, tx)
	stamp := time.Now().UnixNano()
	register := fmt.Sprintf("R%d", stamp)
	slug := fmt.Sprintf("found-%d", stamp)

	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatalf("become the tenant role: %v", err)
	}
	bindSession(t, tx, "", me)
	const found = `SELECT registry.found_organisation($1::uuid, $2, 'Found LLC', $3)::text`

	if !denied(t, tx, found, stranger, slug, register) {
		t.Error("a session founded an organisation for somebody else")
	}

	var tenantID string
	if err := tx.QueryRow(ctx, found, me, slug, register).Scan(&tenantID); err != nil {
		t.Fatalf("a session could not found for its own person: %v", err)
	}

	if _, err := tx.Exec(ctx, `RESET ROLE`); err != nil {
		t.Fatal(err)
	}
	var admin, root bool
	if err := tx.QueryRow(ctx, `
		SELECT bool_or(r.code = 'admin'), bool_or(r.code = 'root')
		  FROM workspace.memberships m
		  JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		  JOIN workspace.roles r ON r.id = mr.role_id
		 WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid`,
		tenantID, me).Scan(&admin, &root); err != nil {
		t.Fatal(err)
	}
	if !root || admin {
		t.Errorf("the founder holds root %v, admin %v; want root and not admin (root names the admins)", root, admin)
	}
	var audited bool
	if err := tx.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM workspace.audit_events
		                 WHERE tenant_id = $1::uuid AND action = 'tenant.self_founded' AND user_id = $2)`,
		tenantID, me).Scan(&audited); err != nil {
		t.Fatal(err)
	}
	if !audited {
		t.Error("founding left no audit row in the new organisation")
	}

	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatal(err)
	}
	bindSession(t, tx, "", stranger)
	const registered = `SELECT register, COALESCE(workspace_id::text, '') FROM registry.registered_organisations($1::uuid, $2)`
	if !denied(t, tx, registered, me, []string{register}) {
		t.Error("a session read registrations for somebody else")
	}
	var got, workspace string
	if err := tx.QueryRow(ctx, registered, stranger, []string{register, "nobody"}).Scan(&got, &workspace); err != nil {
		t.Fatalf("a non-member could not see the register is taken: %v", err)
	}
	if got != register || workspace != "" {
		t.Errorf("a non-member read %q / workspace %q; want the register and no workspace", got, workspace)
	}
	bindSession(t, tx, "", me)
	if err := tx.QueryRow(ctx, registered, me, []string{register}).Scan(&got, &workspace); err != nil || workspace != tenantID {
		t.Errorf("the founder read workspace %q (%v), want %q", workspace, err, tenantID)
	}
	for _, again := range []struct{ name, slug, hint string }{
		{"the same register", slug + "-2", "register"},
		{"the same slug", slug, "register"}, // register is checked first
	} {
		nested, err := tx.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		_, err = nested.Exec(ctx, found, me, again.slug, register)
		_ = nested.Rollback(ctx)
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || pgErr.Code != "23505" || pgErr.Hint != again.hint {
			t.Errorf("%s: want unique_violation with hint %q, got %v", again.name, again.hint, err)
		}
	}
}
