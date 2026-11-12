/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The admin role on the access screen is the root's to change.
 *
 * Run through the guarded pool, bound to gerege_nexus_tenant as a request is:
 * the check reads the caller's own root membership, and a policy that hid it
 * from the tenant role would refuse the root too — the superuser pool would
 * not notice.
 *
 *	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/access/...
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
)

// An administrator who is not root neither grants the admin role nor takes it
// away — the root's included; the root does both, and an administrator's other
// role changes still go through.
func TestOnlyTheRootChangesTheAdminRole(t *testing.T) {
	plain := joinPool(t)
	guarded := guardedJoinPool(t)
	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]

	var orgID, rootRole, adminRole, managerRole string
	if err := plain.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"adminrole-"+suffix).Scan(&orgID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, orgID) })
	if err := plain.QueryRow(ctx, `INSERT INTO workspace.roles (tenant_id, code, name, is_system) VALUES ($1, 'root', 'Root', TRUE) RETURNING id::text`,
		orgID).Scan(&rootRole); err != nil {
		t.Fatal(err)
	}
	if err := plain.QueryRow(ctx, `SELECT id::text FROM workspace.roles WHERE tenant_id=$1 AND code='admin'`, orgID).Scan(&adminRole); err != nil {
		t.Fatal(err)
	}
	if err := plain.QueryRow(ctx, `SELECT id::text FROM workspace.roles WHERE tenant_id=$1 AND code='manager'`, orgID).Scan(&managerRole); err != nil {
		t.Fatal(err)
	}

	member := func(name string, roles ...string) (userID, membershipID string) {
		t.Helper()
		if err := plain.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x',$2) RETURNING id::text`,
			name+"-"+suffix+"@example.mn", name).Scan(&userID); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = plain.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, userID) })
		if err := plain.QueryRow(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2) RETURNING id::text`,
			orgID, userID).Scan(&membershipID); err != nil {
			t.Fatal(err)
		}
		for _, role := range roles {
			if _, err := plain.Exec(ctx, `INSERT INTO workspace.membership_roles (membership_id, role_id) VALUES ($1, $2)`,
				membershipID, role); err != nil {
				t.Fatal(err)
			}
		}
		return userID, membershipID
	}
	founder, founderMembership := member("founder", rootRole, adminRole)
	admin, adminMembership := member("admin", adminRole)
	_, staffMembership := member("staff")

	holds := func(membershipID, roleID string) bool {
		t.Helper()
		var held bool
		if err := plain.QueryRow(ctx,
			`SELECT EXISTS (SELECT 1 FROM workspace.membership_roles WHERE membership_id = $1 AND role_id = $2)`,
			membershipID, roleID).Scan(&held); err != nil {
			t.Fatal(err)
		}
		return held
	}

	h := New(guarded, cache.NewBus(ctx, nil), auth.New(auth.Deps{DB: guarded}))
	setRoles := func(actor, membershipID string, roles ...string) *httptest.ResponseRecorder {
		t.Helper()
		raw, _ := json.Marshal(map[string]any{"roles": roles})
		req := httptest.NewRequest(http.MethodPut, "/", strings.NewReader(string(raw)))
		rc := chi.NewRouteContext()
		rc.URLParams.Add("id", membershipID)
		c := context.WithValue(actingIn(actor, orgID, orgID), chi.RouteCtxKey, rc)
		rec := httptest.NewRecorder()
		h.HandleSetMembershipRoles(rec, req.WithContext(c))
		return rec
	}

	if rec := setRoles(admin, staffMembership, adminRole); rec.Code != http.StatusForbidden {
		t.Errorf("an administrator granting admin answered %d %s, want 403", rec.Code, rec.Body.String())
	}
	if holds(staffMembership, adminRole) {
		t.Error("a refused grant left the admin role behind")
	}
	if rec := setRoles(admin, founderMembership, rootRole); rec.Code != http.StatusForbidden {
		t.Errorf("an administrator taking admin from the root answered %d %s, want 403", rec.Code, rec.Body.String())
	}
	if !holds(founderMembership, adminRole) {
		t.Error("the root lost admin on a refused change")
	}

	if rec := setRoles(founder, staffMembership, adminRole); rec.Code != http.StatusOK {
		t.Errorf("the root granting admin answered %d %s, want 200", rec.Code, rec.Body.String())
	}
	if !holds(staffMembership, adminRole) {
		t.Error("the root's grant did not make an administrator")
	}
	if rec := setRoles(admin, staffMembership, adminRole, managerRole); rec.Code != http.StatusOK {
		t.Errorf("an administrator adding manager to an administrator answered %d %s, want 200", rec.Code, rec.Body.String())
	}
	if rec := setRoles(founder, adminMembership); rec.Code != http.StatusOK {
		t.Errorf("the root taking admin back answered %d %s, want 200", rec.Code, rec.Body.String())
	}
	if holds(adminMembership, adminRole) {
		t.Error("the root's removal left the admin role")
	}
}
