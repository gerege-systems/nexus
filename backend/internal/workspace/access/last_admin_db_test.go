/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package access

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/platform/cache"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// The administrator an organisation must keep is one who can act: a
// deactivated member still holding the admin role is not who it is left with.
func TestTheLastActiveAdministratorKeepsAdmin(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]

	var orgID, adminRole, managerRole string
	if err := pool.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"lastadmin-"+suffix).Scan(&orgID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, orgID) })
	// The roles an organisation is founded with.
	if err := pool.QueryRow(ctx, `SELECT id::text FROM workspace.roles WHERE tenant_id=$1 AND code='admin'`, orgID).Scan(&adminRole); err != nil {
		t.Fatal(err)
	}
	if err := pool.QueryRow(ctx, `SELECT id::text FROM workspace.roles WHERE tenant_id=$1 AND code='manager'`, orgID).Scan(&managerRole); err != nil {
		t.Fatal(err)
	}

	administrator := func(name string) (userID, membershipID string) {
		t.Helper()
		if err := pool.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x',$2) RETURNING id::text`,
			name+"-"+suffix+"@example.mn", name).Scan(&userID); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, userID) })
		if err := pool.QueryRow(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2) RETURNING id::text`,
			orgID, userID).Scan(&membershipID); err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES ($1, $2)`,
			membershipID, adminRole); err != nil {
			t.Fatal(err)
		}
		return userID, membershipID
	}
	_, actingMembership := administrator("acting")
	_, awayMembership := administrator("away")
	// Who hands out and takes back the admin role: the organisation's root,
	// who holds root and nothing else here, so it is not counted as an
	// administrator who remains.
	var root string
	if err := pool.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x','root') RETURNING id::text`,
		"root-"+suffix+"@example.mn").Scan(&root); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, root) })
	if _, err := pool.Exec(ctx, `
		WITH ro AS (INSERT INTO workspace.roles (tenant_id, code, name, is_system) VALUES ($1, 'root', 'Root', TRUE) RETURNING id),
		     m AS (INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2) RETURNING id)
		INSERT INTO workspace.membership_roles (membership_id, role_id) SELECT m.id, ro.id FROM m, ro`, orgID, root); err != nil {
		t.Fatal(err)
	}
	setActive := func(membershipID string, active bool) {
		t.Helper()
		if _, err := pool.Exec(ctx,
			`UPDATE workspace.memberships SET active = $2::boolean,
			        deactivated_at = CASE WHEN $2::boolean THEN NULL ELSE NOW() END
			  WHERE id = $1`, membershipID, active); err != nil {
			t.Fatal(err)
		}
	}
	holdsAdmin := func(membershipID string) bool {
		t.Helper()
		var held bool
		if err := pool.QueryRow(ctx,
			`SELECT EXISTS (SELECT 1 FROM workspace.membership_roles WHERE membership_id = $1 AND role_id = $2)`,
			membershipID, adminRole).Scan(&held); err != nil {
			t.Fatal(err)
		}
		return held
	}

	h := New(pool, cache.NewBus(ctx, nil), auth.New(auth.Deps{DB: pool}))
	setRoles := func(membershipID string, roles ...string) *httptest.ResponseRecorder {
		t.Helper()
		raw, _ := json.Marshal(map[string]any{"roles": roles})
		req := httptest.NewRequest(http.MethodPut, "/", strings.NewReader(string(raw)))
		rc := chi.NewRouteContext()
		rc.URLParams.Add("id", membershipID)
		c := context.WithValue(req.Context(), chi.RouteCtxKey, rc)
		c = nexus.WithWorkspaceID(c, orgID)
		c = nexus.WithUser(c, nexus.UserClaims{UserID: root, WorkspaceID: orgID, IsAdmin: true})
		rec := httptest.NewRecorder()
		h.HandleSetMembershipRoles(rec, req.WithContext(c))
		return rec
	}

	// The other administrator is deactivated: the acting one is the last who
	// can act, and keeps admin.
	setActive(awayMembership, false)
	if rec := setRoles(actingMembership, managerRole); rec.Code != http.StatusConflict {
		t.Fatalf("demoting the last active administrator answered %d %s, want 409", rec.Code, rec.Body.String())
	}
	if !holdsAdmin(actingMembership) {
		t.Fatal("the last active administrator lost admin on a refused change")
	}

	// Taking admin from the deactivated one is fine: an active one remains.
	if rec := setRoles(awayMembership, managerRole); rec.Code != http.StatusOK {
		t.Fatalf("demoting a deactivated administrator answered %d %s, want 200", rec.Code, rec.Body.String())
	}
	if holdsAdmin(awayMembership) {
		t.Fatal("the deactivated administrator still holds admin")
	}

	// With a second administrator who is active, the first may step down.
	setActive(awayMembership, true)
	if rec := setRoles(awayMembership, adminRole); rec.Code != http.StatusOK {
		t.Fatalf("making the second administrator again answered %d %s, want 200", rec.Code, rec.Body.String())
	}
	if rec := setRoles(actingMembership, managerRole); rec.Code != http.StatusOK {
		t.Fatalf("demoting with another active administrator answered %d %s, want 200", rec.Code, rec.Body.String())
	}
	if holdsAdmin(actingMembership) {
		t.Fatal("the demoted administrator still holds admin")
	}

	// And the one who is left cannot be the next to go.
	if rec := setRoles(awayMembership, managerRole); rec.Code != http.StatusConflict {
		t.Fatalf("demoting the only administrator answered %d %s, want 409", rec.Code, rec.Body.String())
	}
}
