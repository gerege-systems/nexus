/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The door's refusals, raised by the real function and read by the handler's
 * mapping. The unit test beside this one builds the errors by hand, and a
 * hand-built error agreed with the mapping for as long as both said P0001 —
 * which the function never raised.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/person/...
 */

package person

import (
	"context"
	"net/http"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestTheDoorsRefusalsReachThePersonInTheirOwnWords(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	store := New(pool)

	unique := func(prefix string) string {
		return prefix + "-" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	}
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := pool.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	person := func() string {
		t.Helper()
		var id string
		if err := pool.QueryRow(ctx,
			`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Refused') RETURNING id::text`,
			unique("refused")+"@example.mn").Scan(&id); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1::uuid`, id) })
		return id
	}
	organisation := func(kind, owner string) (string, string) {
		t.Helper()
		slug := unique("refusing")
		var id string
		if err := pool.QueryRow(ctx,
			`INSERT INTO registry.tenants (slug, name, kind, owner_user_id)
			 VALUES ($1, $1, $2, NULLIF($3, '')::uuid) RETURNING id::text`,
			slug, kind, owner).Scan(&id); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, id) })
		return id, slug
	}

	asking := person()
	_, homeSlug := organisation("personal", person())
	suspendedID, suspendedSlug := organisation("organisation", "")
	exec(`UPDATE registry.tenants SET suspended_at = NOW() WHERE id = $1::uuid`, suspendedID)
	memberID, memberSlug := organisation("organisation", "")
	exec(`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)`, memberID, asking)

	cases := []struct {
		name, slug, message string
		status              int
	}{
		{"a name nobody answers to", unique("nobody"), "no organisation answers to that name", http.StatusNotFound},
		{"somebody's home", homeSlug, "no organisation answers to that name", http.StatusNotFound},
		{"a suspended organisation", suspendedSlug, "this organisation is not accepting members", http.StatusConflict},
		{"an organisation the person is already in", memberSlug, "you are already a member of this organisation", http.StatusConflict},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := store.Ask(ctx, asking, c.slug, "")
			if err == nil {
				t.Fatal("the function let the request through")
			}
			status, message, known := askRefusal(err)
			if !known || status != c.status || message != c.message {
				t.Errorf("%v: answered (%d, %q, known=%v), want (%d, %q)", err, status, message, known, c.status, c.message)
			}
		})
	}
}
