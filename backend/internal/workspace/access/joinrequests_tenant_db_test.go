/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * One person, two organisations, one permission.
 *
 * join_requests carries 00037's wide tenant_isolation policy: a session that has
 * switched on several organisations reads all of their queues. The permission
 * to answer a queue is checked for the organisation being acted in and no
 * other. These tests are the gap between the two, run through a guarded pool —
 * the connection is bound to gerege_nexus_tenant exactly as dbguard binds a
 * request — because the plain pool the rest of this package uses is a
 * superuser, outside every policy, and would pass with the clause removed.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/access/...
 */

package access

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/dbguard"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

func guardedJoinPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatalf("parse dsn: %v", err)
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	pool, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(pool.Close)
	probeCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := guard.Probe(probeCtx, pool); err != nil {
		t.Fatalf("probe: %v", err)
	}
	if !guard.Enabled() {
		t.Skip("the test database carries no row-level security policies")
	}
	return pool
}

// actingIn is what auth.Middleware builds for a session acting in one
// organisation with both of them switched on.
func actingIn(userID, tenantID string, allowed ...string) context.Context {
	ctx := nexus.WithUser(context.Background(), nexus.UserClaims{UserID: userID, WorkspaceID: tenantID})
	ctx = nexus.WithWorkspaceID(ctx, tenantID)
	return nexus.WithAllowedWorkspaces(ctx, allowed)
}

// A manager of A who is a plain member of B neither reads nor answers B's
// queue from A — and still can from B, where whether they may is
// RequirePermission's question, not this one's.
func TestAQueueIsAnsweredOnlyFromItsOwnOrganisation(t *testing.T) {
	plain := joinPool(t)
	guarded := guardedJoinPool(t)
	ctx := context.Background()

	// The request lands in B, made through the real function.
	asking, orgB, requestID := asker(t, plain)

	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var orgA, manager string
	if err := plain.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"managed-"+suffix).Scan(&orgA); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, orgA) })
	if err := plain.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x','Manager') RETURNING id::text`,
		"manager-"+suffix+"@example.mn").Scan(&manager); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = plain.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, manager) })
	// Real memberships, each in the tenant it belongs to: the manager in both,
	// and the asker as a colleague in A. The second is what makes the leak
	// real. registry.users' person_isolation (00102) shows a tenant session only
	// people it shares a visible membership with, and the queue joins users —
	// an asker who belongs nowhere is dropped from every queue by that join,
	// and a test built on one would pass with the tenant clause deleted.
	for _, member := range []struct{ tenant, user string }{{orgA, manager}, {orgB, manager}, {orgA, asking}} {
		if _, err := plain.Exec(ctx,
			`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)`,
			member.tenant, member.user); err != nil {
			t.Fatal(err)
		}
	}

	fromA := actingIn(manager, orgA, orgA, orgB)
	handlers := New(guarded, nil, auth.New(auth.Deps{DB: guarded}))

	// The fixture is the case the finding is about: through the policies alone
	// — the queue's own join included, without its tenant clause — this
	// session reads B's request. Without it the assertions below would pass for
	// the wrong reason.
	var throughPolicy int
	if err := guarded.QueryRow(fromA,
		`SELECT count(*) FROM workspace.join_requests j JOIN registry.users u ON u.id = j.user_id
		  WHERE j.id = $1::uuid`, requestID).Scan(&throughPolicy); err != nil {
		t.Fatal(err)
	}
	if throughPolicy != 1 {
		t.Fatalf("the bound session sees %d of B's requests through the policy, want 1: the test proves nothing", throughPolicy)
	}

	queue, _, err := handlers.PendingJoinRequests(fromA, orgA)
	if err != nil {
		t.Fatalf("list A's queue: %v", err)
	}
	for _, one := range queue {
		if one.ID == requestID {
			t.Errorf("A's queue shows B's request from %s <%s>", one.Name, one.Email)
		}
	}

	for _, id := range []string{requestID, "not-a-uuid"} {
		if err := handlers.Decide(fromA, orgA, id, manager, true); !errors.Is(err, ErrNoSuchRequest) {
			t.Errorf("deciding %q from A: got %v, want ErrNoSuchRequest (a 404, not a 500)", id, err)
		}
	}

	var status string
	var member bool
	if err := plain.QueryRow(ctx,
		`SELECT status, EXISTS (SELECT 1 FROM workspace.memberships WHERE tenant_id = $2::uuid AND user_id = $3::uuid)
		   FROM workspace.join_requests WHERE id = $1::uuid`,
		requestID, orgB, asking).Scan(&status, &member); err != nil {
		t.Fatal(err)
	}
	if status != "PENDING" || member {
		t.Fatalf("after A's refused attempt the request is %q and membership=%v", status, member)
	}

	// From B the same session reads and answers it: the clause narrows to the
	// acting organisation, it does not hide the queue from its own.
	fromB := actingIn(manager, orgB, orgA, orgB)
	queue, _, err = handlers.PendingJoinRequests(fromB, orgB)
	if err != nil {
		t.Fatalf("list B's queue: %v", err)
	}
	found := false
	for _, one := range queue {
		found = found || one.ID == requestID
	}
	if !found {
		t.Error("B's own queue does not show B's request")
	}
	if err := handlers.Decide(fromB, orgB, requestID, manager, false); err != nil {
		t.Errorf("deciding from B: %v", err)
	}
}
