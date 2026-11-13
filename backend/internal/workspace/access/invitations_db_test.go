/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package access

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/platform/cache"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// An organisation's administrator invites, lists and revokes member
// invitations (invitations.go). The handlers run on testutil.AppPool, so each
// request is the tenant role bound to the caller's organisation and
// workspace.member_invitations' tenant_isolation is what keeps two
// organisations apart; the fixtures are written by the owner under the
// organisations they belong to.
func TestAnAdministratorInvitesOnlyIntoTheirOwnOrganisation(t *testing.T) {
	owner := testutil.DB(t)
	app := testutil.AppPool(t)
	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	digits := fmt.Sprintf("%08d", time.Now().UnixNano()%100000000)
	reg := "ЖИ" + digits

	org := func(name string) (orgID, clerkID, adminRoleID string) {
		t.Helper()
		if err := owner.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
			name+"-"+suffix).Scan(&orgID); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = owner.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, orgID) })
		// A new organisation is seeded with the platform's roles (admin among
		// them); the fixture's own role has a code of its own.
		if err := owner.QueryRow(ctx, `INSERT INTO workspace.roles (tenant_id, code, name) VALUES ($1, $2, 'Clerk') RETURNING id::text`,
			orgID, "clerk_"+suffix).Scan(&clerkID); err != nil {
			t.Fatal(err)
		}
		if err := owner.QueryRow(ctx, `
			INSERT INTO workspace.roles (tenant_id, code, name, is_system) VALUES ($1, 'admin', 'Admin', TRUE)
			ON CONFLICT (tenant_id, code) DO UPDATE SET active = TRUE RETURNING id::text`,
			orgID).Scan(&adminRoleID); err != nil {
			t.Fatal(err)
		}
		return orgID, clerkID, adminRoleID
	}
	person := func(name, orgID string) string {
		t.Helper()
		var id string
		if err := owner.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', $2) RETURNING id::text`,
			name+"-"+suffix+"@example.mn", name).Scan(&id); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = owner.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, id) })
		if _, err := owner.Exec(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2)`, orgID, id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	orgA, clerkA, adminRoleA := org("invite-a")
	orgB, clerkB, _ := org("invite-b")
	adminA, staffA, adminB := person("admin-a", orgA), person("staff-a", orgA), person("admin-b", orgB)

	h := New(app, cache.NewBus(ctx, nil), auth.New(auth.Deps{DB: app}))
	type caller struct {
		userID, orgID       string
		admin, impersonated bool
	}
	call := func(c caller, method, path, body string) *httptest.ResponseRecorder {
		t.Helper()
		router := chi.NewRouter()
		router.Use(func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				rc := nexus.WithWorkspaceID(r.Context(), c.orgID)
				rc = nexus.WithUser(rc, nexus.UserClaims{UserID: c.userID, WorkspaceID: c.orgID, IsAdmin: c.admin, Impersonated: c.impersonated})
				next.ServeHTTP(w, r.WithContext(rc))
			})
		})
		h.Routes(router)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
		return rec
	}
	expect := func(rec *httptest.ResponseRecorder, status int, contains string) {
		t.Helper()
		if rec.Code != status || !strings.Contains(rec.Body.String(), contains) {
			t.Fatalf("got %d %s, want %d containing %q", rec.Code, rec.Body.String(), status, contains)
		}
	}
	open := func(orgID string) (ids []string) {
		t.Helper()
		rows, err := owner.Query(ctx, `SELECT id::text FROM workspace.member_invitations
			WHERE tenant_id = $1 AND reg_number = $2 AND revoked_at IS NULL AND accepted_at IS NULL`, orgID, reg)
		if err != nil {
			t.Fatal(err)
		}
		defer rows.Close()
		for rows.Next() {
			var id string
			if err := rows.Scan(&id); err != nil {
				t.Fatal(err)
			}
			ids = append(ids, id)
		}
		if err := rows.Err(); err != nil {
			t.Fatal(err)
		}
		return ids
	}
	regOf := func(id string) *string {
		t.Helper()
		var stored *string
		if err := owner.QueryRow(ctx, `SELECT reg_number FROM workspace.member_invitations WHERE id = $1`, id).Scan(&stored); err != nil {
			t.Fatal(err)
		}
		return stored
	}
	audited := func(orgID, action string) bool {
		t.Helper()
		var found, leaked bool
		if err := owner.QueryRow(ctx, `
			SELECT EXISTS (SELECT 1 FROM workspace.audit_events WHERE tenant_id = $1 AND action = $2),
			       EXISTS (SELECT 1 FROM workspace.audit_events WHERE tenant_id = $1 AND details::text LIKE '%' || $3::text || '%')`,
			orgID, action, digits).Scan(&found, &leaked); err != nil {
			t.Fatal(err)
		}
		if leaked {
			t.Fatal("the register number reached the audit trail")
		}
		return found
	}

	asAdminA := caller{userID: adminA, orgID: orgA, admin: true}
	asAdminB := caller{userID: adminB, orgID: orgB, admin: true}
	invite := func(role string) string {
		return `{"reg_number":"` + reg + `","name":"Дорж Бат","role_id":"` + role + `"}`
	}

	// Who may not: a member who is not an administrator, and an operator
	// acting as the administrator.
	expect(call(caller{userID: staffA, orgID: orgA}, http.MethodPost, "/admin/access/invitations", invite(clerkA)), http.StatusForbidden, "")
	expect(call(caller{userID: adminA, orgID: orgA, admin: true, impersonated: true}, http.MethodPost, "/admin/access/invitations", invite(clerkA)),
		http.StatusForbidden, "")
	expect(call(asAdminA, http.MethodPost, "/admin/access/invitations", `{"reg_number":"12345","name":"Бат"}`), http.StatusBadRequest, "register number")
	// Another organisation's role, and the role only the root gives.
	expect(call(asAdminA, http.MethodPost, "/admin/access/invitations", invite(clerkB)), http.StatusBadRequest, "no such role")
	expect(call(asAdminA, http.MethodPost, "/admin/access/invitations", invite(adminRoleA)), http.StatusForbidden, "root")
	if len(open(orgA)) != 0 || len(open(orgB)) != 0 {
		t.Fatal("a refused invitation was recorded")
	}

	// The organisation named in the body is not where it goes: the session's is.
	body := `{"reg_number":" жи` + digits + ` ","name":"Дорж Бат","role_id":"` + clerkA + `","tenant_id":"` + orgB + `"}`
	expect(call(asAdminA, http.MethodPost, "/admin/access/invitations", body), http.StatusCreated, `"expires_at"`)
	first := open(orgA)
	if len(first) != 1 || len(open(orgB)) != 0 {
		t.Fatalf("open invitations: A %v, B %v; want one in A", first, open(orgB))
	}
	var lifetime int64
	var invitedBy string
	if err := owner.QueryRow(ctx, `SELECT EXTRACT(EPOCH FROM expires_at - created_at)::bigint, invited_by::text
		FROM workspace.member_invitations WHERE id = $1`, first[0]).Scan(&lifetime, &invitedBy); err != nil {
		t.Fatal(err)
	}
	if lifetime != invitationLifetimeDays*24*3600 || invitedBy != adminA {
		t.Fatalf("lifetime %v by %s", lifetime, invitedBy)
	}
	if !audited(orgA, "access.invitation.create") {
		t.Fatal("the invitation is not on the organisation's trail")
	}
	// Inviting again renews the same invitation.
	expect(call(asAdminA, http.MethodPost, "/admin/access/invitations", invite("")), http.StatusCreated, "")
	if again := open(orgA); len(again) != 1 || again[0] != first[0] {
		t.Fatalf("inviting again gave %v, want %v renewed", again, first)
	}

	// The list: this organisation's only, the register number masked.
	list := call(asAdminA, http.MethodGet, "/admin/access/invitations", "")
	expect(list, http.StatusOK, first[0])
	if strings.Contains(list.Body.String(), digits) || !strings.Contains(list.Body.String(), "ЖИ******"+digits[6:]) {
		t.Fatalf("the list shows the register number unmasked: %s", list.Body.String())
	}
	if rec := call(asAdminB, http.MethodGet, "/admin/access/invitations", ""); strings.Contains(rec.Body.String(), first[0]) {
		t.Fatal("organisation B lists A's invitation")
	}
	// An expired invitation is not listed, and reading the list clears its
	// register number.
	var expired string
	if err := owner.QueryRow(ctx, `INSERT INTO workspace.member_invitations (tenant_id, reg_number, name, expires_at)
		VALUES ($1, $2, 'Хуучин', now() - interval '1 minute') RETURNING id::text`, orgA, "ХУ"+digits).Scan(&expired); err != nil {
		t.Fatal(err)
	}
	if rec := call(asAdminA, http.MethodGet, "/admin/access/invitations", ""); strings.Contains(rec.Body.String(), expired) {
		t.Fatal("an expired invitation is listed as pending")
	}
	if regOf(expired) != nil {
		t.Fatal("the expired invitation kept the register number")
	}

	// The database refuses the tenant role a row for another organisation,
	// whatever a handler might ask.
	if _, err := app.Exec(testutil.TenantContext(orgA, adminA), `
		INSERT INTO workspace.member_invitations (tenant_id, reg_number, name, expires_at)
		VALUES ($1, $2, 'x', now() + interval '1 day')`, orgB, reg); err == nil {
		t.Fatal("organisation A's session wrote an invitation into B")
	}

	// B cannot revoke A's; an operator acting as A's administrator cannot;
	// A's administrator can, once.
	expect(call(asAdminB, http.MethodDelete, "/admin/access/invitations/"+first[0], ""), http.StatusNotFound, "")
	expect(call(caller{userID: adminA, orgID: orgA, admin: true, impersonated: true}, http.MethodDelete, "/admin/access/invitations/"+first[0], ""),
		http.StatusForbidden, "")
	if len(open(orgA)) != 1 {
		t.Fatal("the invitation was revoked by somebody who may not")
	}
	expect(call(asAdminA, http.MethodDelete, "/admin/access/invitations/"+first[0], ""), http.StatusOK, "revoked")
	expect(call(asAdminA, http.MethodDelete, "/admin/access/invitations/"+first[0], ""), http.StatusNotFound, "")
	expect(call(asAdminA, http.MethodDelete, "/admin/access/invitations/not-a-uuid", ""), http.StatusNotFound, "")
	if len(open(orgA)) != 0 || !audited(orgA, "access.invitation.revoke") {
		t.Fatal("the revocation did not close the invitation, or is not on the trail")
	}
	if regOf(first[0]) != nil {
		t.Fatal("the revoked invitation kept the register number")
	}

	// The organisation's budget, counted in the database: two written this
	// hour above (the expired fixture and the revoked one), twenty-eight more
	// make thirty, and the next is refused. B's budget is its own.
	if _, err := owner.Exec(ctx, `INSERT INTO workspace.member_invitations (tenant_id, reg_number, name, expires_at)
		SELECT $1, 'ТТ' || lpad(g::text, 8, '0'), 'x', now() + interval '1 day' FROM generate_series(1, 28) g`, orgA); err != nil {
		t.Fatal(err)
	}
	limited := call(asAdminA, http.MethodPost, "/admin/access/invitations", invite(clerkA))
	expect(limited, http.StatusTooManyRequests, "")
	// Until the oldest of the thirty leaves the hour: written moments ago, so
	// close to an hour, and never nothing.
	if wait, err := strconv.Atoi(limited.Header().Get("Retry-After")); err != nil || wait < 3000 || wait > 3600 {
		t.Fatalf("Retry-After %q", limited.Header().Get("Retry-After"))
	}
	expect(call(asAdminB, http.MethodPost, "/admin/access/invitations", invite(clerkB)), http.StatusCreated, "")
}
