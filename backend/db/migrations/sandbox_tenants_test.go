/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package migrations_test

import (
	"context"
	"errors"
	"regexp"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// 00164: a session opens a sandbox for its own person only, once; it is an
// organisation its person administers, and it never takes a legal identity or
// stops being a sandbox.
func TestASandboxIsOnePerPersonAndNeverACompany(t *testing.T) {
	pool := schemaPool(t)
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	me, stranger := twoPeople(t, tx)
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatalf("become the tenant role: %v", err)
	}
	bindSession(t, tx, "", me)
	const open = `SELECT id::text, created FROM registry.found_sandbox($1::uuid, $2)`

	if !denied(t, tx, open, stranger, "") {
		t.Error("a session opened a sandbox for somebody else")
	}

	var first string
	var created bool
	if err := tx.QueryRow(ctx, open, me, "").Scan(&first, &created); err != nil || !created {
		t.Fatalf("a session could not open its own sandbox: %v (created %v)", err, created)
	}
	var again string
	if err := tx.QueryRow(ctx, open, me, "Another name").Scan(&again, &created); err != nil {
		t.Fatal(err)
	}
	if again != first || created {
		t.Errorf("a second open made %q (created %v), want the first %q", again, created, first)
	}

	if _, err := tx.Exec(ctx, `RESET ROLE`); err != nil {
		t.Fatal(err)
	}
	var slug, name, kind, legal string
	var sandbox, admin, audited bool
	if err := tx.QueryRow(ctx, `
		SELECT t.slug, t.name, t.kind, t.sandbox, p.legal_name,
		       EXISTS (SELECT 1 FROM workspace.memberships m
		                 JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		                 JOIN workspace.roles r ON r.id = mr.role_id
		                WHERE m.tenant_id = t.id AND m.user_id = $2::uuid AND r.code = 'admin'),
		       EXISTS (SELECT 1 FROM workspace.audit_events a
		                WHERE a.tenant_id = t.id AND a.action = 'tenant.sandbox_founded' AND a.user_id = $2::text)
		  FROM registry.tenants t JOIN workspace.tenant_profiles p ON p.tenant_id = t.id
		 WHERE t.id = $1::uuid`, first, me).Scan(&slug, &name, &kind, &sandbox, &legal, &admin, &audited); err != nil {
		t.Fatal(err)
	}
	if !regexp.MustCompile(`^sbx-[a-z2-7]{10}$`).MatchString(slug) {
		t.Errorf("slug %q, want sbx-<10 base32>", slug)
	}
	if name != "Session bound · Sandbox" || kind != "organisation" || !sandbox || legal != "" {
		t.Errorf("name %q kind %q sandbox %v legal name %q", name, kind, sandbox, legal)
	}
	if !admin || !audited {
		t.Errorf("founder is admin: %v; audited: %v", admin, audited)
	}

	refused := func(what, sql string, args ...any) {
		t.Helper()
		nested, err := tx.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		_, err = nested.Exec(ctx, sql, args...)
		_ = nested.Rollback(ctx)
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || pgErr.Code != "23514" || pgErr.Hint != "sandbox_tenant" {
			t.Errorf("%s: want check_violation hinted sandbox_tenant, got %v", what, err)
		}
	}
	for _, column := range []string{"legal_name", "registration_number", "tax_number"} {
		refused("a sandbox's "+column, `UPDATE workspace.tenant_profiles SET `+pgx.Identifier{column}.Sanitize()+` = 'X' WHERE tenant_id = $1::uuid`, first)
	}
	refused("a sandbox becoming an organisation", `UPDATE registry.tenants SET sandbox = false WHERE id = $1::uuid`, first)
	if _, err := tx.Exec(ctx, `UPDATE workspace.tenant_profiles SET phone = '99112233' WHERE tenant_id = $1::uuid`, first); err != nil {
		t.Errorf("a sandbox's ordinary profile field was refused: %v", err)
	}

	var organisation string
	if err := tx.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ('sandbox-test-' || md5(random()::text), 'Real LLC') RETURNING id::text`).
		Scan(&organisation); err != nil {
		t.Fatal(err)
	}
	refused("an organisation becoming a sandbox", `UPDATE registry.tenants SET sandbox = true WHERE id = $1::uuid`, organisation)
	if _, err := tx.Exec(ctx, `UPDATE workspace.tenant_profiles SET registration_number = '1234567' WHERE tenant_id = $1::uuid`, organisation); err != nil {
		t.Errorf("an organisation's register was refused: %v", err)
	}
	var legalName string
	if err := tx.QueryRow(ctx, `SELECT legal_name FROM workspace.tenant_profiles WHERE tenant_id = $1::uuid`, organisation).Scan(&legalName); err != nil || legalName != "Real LLC" {
		t.Errorf("an organisation's profile starts with legal name %q (%v), want its name", legalName, err)
	}
}
