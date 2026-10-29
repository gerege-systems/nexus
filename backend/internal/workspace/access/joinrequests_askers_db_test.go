/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The queue names somebody from outside.
 *
 * The person asking to join is, almost by definition, not a member, and
 * registry.users' person_isolation (00102) hides non-members from a tenant
 * session. These tests run the queue through a guarded pool bound to
 * gerege_nexus_tenant, with an asker who belongs nowhere the organisation can
 * see — the fixture #36's test had to avoid.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/access/...
 */

package access

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
)

// memberOf makes a person who belongs to one organisation, cleaned up after.
func memberOf(t *testing.T, plain *pgxpool.Pool, tenantID, name string) string {
	t.Helper()
	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var id string
	if err := plain.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x',$2) RETURNING id::text`,
		name+"-"+suffix+"@example.mn", name).Scan(&id); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = plain.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, id) })
	if tenantID != "" {
		if _, err := plain.Exec(ctx,
			`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)`,
			tenantID, id); err != nil {
			t.Fatal(err)
		}
	}
	return id
}

func TestTheQueueNamesAnOutsiderToItsOwnOrganisationOnly(t *testing.T) {
	plain := joinPool(t)
	guarded := guardedJoinPool(t)
	ctx := context.Background()

	// An outsider asks A through the real function. A second outsider (whom
	// asker also has ask an organisation of their own) asks A too and is
	// declined, and a third person never asks anybody.
	outsider, orgA, requestID := asker(t, plain)
	declined, _, _ := asker(t, plain)
	var outsiderEmail string
	if err := plain.QueryRow(ctx, `SELECT email FROM registry.users WHERE id = $1::uuid`, outsider).Scan(&outsiderEmail); err != nil {
		t.Fatal(err)
	}
	var slugA, declinedRequest string
	if err := plain.QueryRow(ctx, `SELECT slug FROM registry.tenants WHERE id = $1::uuid`, orgA).Scan(&slugA); err != nil {
		t.Fatal(err)
	}
	if _, err := plain.Exec(ctx, `SELECT registry.request_to_join($1::uuid, $2::text, '')`, declined, slugA); err != nil {
		t.Fatal(err)
	}
	if err := plain.QueryRow(ctx,
		`SELECT id::text FROM workspace.join_requests WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
		orgA, declined).Scan(&declinedRequest); err != nil {
		t.Fatal(err)
	}
	managerA := memberOf(t, plain, orgA, "manager-a")
	if err := handlersFor(plain).Decide(ctx, orgA, declinedRequest, managerA, false); err != nil {
		t.Fatalf("decline: %v", err)
	}
	bystander := memberOf(t, plain, "", "bystander")

	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var orgB string
	if err := plain.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"other-"+suffix).Scan(&orgB); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, orgB) })
	managerB := memberOf(t, plain, orgB, "manager-b")

	fromA := actingIn(managerA, orgA, orgA)
	fromB := actingIn(managerB, orgB, orgB)
	handlers := New(guarded, nil, auth.New(auth.Deps{DB: guarded}))

	// The finding: through person_isolation alone A's session cannot see the
	// outsider. Without this the test below would pass for the wrong reason.
	visible := func(ctx context.Context, ids ...string) int {
		t.Helper()
		var n int
		if err := guarded.QueryRow(ctx,
			`SELECT count(*) FROM registry.users WHERE id = ANY($1::uuid[])`, ids).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if n := visible(fromA, outsider, declined, bystander); n != 0 {
		t.Fatalf("A's session sees %d of the three outsiders through the users policy, want 0: the test proves nothing", n)
	}

	queue, _, err := handlers.PendingJoinRequests(fromA, orgA)
	if err != nil {
		t.Fatalf("list A's queue: %v", err)
	}
	var found *JoinRequest
	for i := range queue {
		if queue[i].ID == requestID {
			found = &queue[i]
		}
		if queue[i].UserID == declined {
			t.Error("A's queue shows a request that was already declined")
		}
	}
	if found == nil {
		t.Fatal("A's queue does not show the outsider who asked A")
	}
	if found.UserID != outsider || found.Email != outsiderEmail || found.Name == "" {
		t.Errorf("A's queue names the asker %q <%s> (%s), want <%s> (%s)",
			found.Name, found.Email, found.UserID, outsiderEmail, outsider)
	}

	// The function names this organisation's pending askers and nobody else.
	rows, err := guarded.Query(fromA, `SELECT id::text FROM registry.join_request_askers($1::uuid)`, orgA)
	if err != nil {
		t.Fatal(err)
	}
	var named []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			t.Fatal(err)
		}
		named = append(named, id)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	if len(named) != 1 || named[0] != outsider {
		t.Errorf("join_request_askers(A) names %v, want only the outsider %s", named, outsider)
	}

	// And it widened nothing: the users table still hides all three.
	if n := visible(fromA, outsider, declined, bystander); n != 0 {
		t.Errorf("after reading the queue A's session sees %d outsiders in registry.users, want 0", n)
	}

	// Another organisation neither sees the request in its queue nor can ask
	// the function for A's askers.
	queue, _, err = handlers.PendingJoinRequests(fromB, orgB)
	if err != nil {
		t.Fatalf("list B's queue: %v", err)
	}
	for _, one := range queue {
		if one.ID == requestID || one.UserID == outsider {
			t.Errorf("B's queue shows A's asker %s <%s>", one.Name, one.Email)
		}
	}
	var pgErr *pgconn.PgError
	err = guarded.QueryRow(fromB, `SELECT count(*) FROM registry.join_request_askers($1::uuid)`, orgA).Scan(new(int))
	if !errors.As(err, &pgErr) || pgErr.Code != "42501" {
		t.Errorf("B's session asking for A's askers: got %v, want insufficient_privilege", err)
	}
}
