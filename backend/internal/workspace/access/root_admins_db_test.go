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
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/platform/cache"
	kerneleid "github.com/gerege-systems/nexus/backend/internal/platform/eid"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// The root makes administrators: itself at once (a Latin-typed register
// matches), anybody else once they approve by e-ID — and only the invited
// register counts. A member who is not root is refused, and root takes the
// administrator role back.
func TestTheRootMakesTheAdministrators(t *testing.T) {
	pool := joinPool(t)
	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	digits := fmt.Sprintf("%08d", time.Now().UnixNano()%100000000)
	rootReg, inviteeReg := "УВ"+digits, "АХ"+digits

	var orgID string
	if err := pool.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"rootadm-"+suffix).Scan(&orgID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, orgID) })
	if _, err := pool.Exec(ctx, `INSERT INTO workspace.roles (tenant_id, code, name, is_system) VALUES ($1, 'root', 'Root', TRUE)`, orgID); err != nil {
		t.Fatal(err)
	}
	person := func(name, reg string, member bool) string {
		t.Helper()
		var id string
		if err := pool.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x',$2) RETURNING id::text`,
			name+"-"+suffix+"@example.mn", name).Scan(&id); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, id) })
		if reg != "" {
			if _, err := pool.Exec(ctx, `INSERT INTO registry.user_eid_identities (user_id, reg_number, person_etsi) VALUES ($1, $2, $3)`,
				id, reg, "PNOMN-"+reg); err != nil {
				t.Fatal(err)
			}
		}
		if member {
			if _, err := pool.Exec(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1, $2)`, orgID, id); err != nil {
				t.Fatal(err)
			}
		}
		return id
	}
	root := person("root", rootReg, true)
	staff := person("staff", "", true)
	invitee := person("invitee", inviteeReg, false)
	if _, err := pool.Exec(ctx, `INSERT INTO workspace.membership_roles (membership_id, role_id)
		SELECT m.id, r.id FROM workspace.memberships m JOIN workspace.roles r ON r.tenant_id = m.tenant_id AND r.code = 'root'
		 WHERE m.tenant_id = $1 AND m.user_id = $2`, orgID, root); err != nil {
		t.Fatal(err)
	}

	// The rail: s-ok is approved by the invitee, s-other by somebody else.
	pollState := "RUNNING"
	h := New(pool, cache.NewBus(ctx, nil), auth.New(auth.Deps{DB: pool}))
	h.UseAdminInvites(AdminInviteRail{
		Start: func(_ context.Context, reg, text string) (*nexus.SignatureCeremony, error) {
			if !strings.Contains(text, "байгууллагын админ болох урилга") {
				t.Errorf("the prompt says %q", text)
			}
			return &nexus.SignatureCeremony{SessionID: "s-" + reg + "-" + suffix, VerificationCode: "1234"}, nil
		},
		Poll: func(_ context.Context, sessionID string) (string, *kerneleid.EIDIdentity, error) {
			if pollState != "COMPLETE" {
				return pollState, nil, nil
			}
			reg := strings.TrimPrefix(strings.TrimSuffix(sessionID, "-"+suffix), "s-")
			if reg != inviteeReg {
				reg = "АА00000000" // somebody else approved
			}
			// Latin-typed, as a phone may report it: A and X are lookalikes.
			return "COMPLETE", &kerneleid.EIDIdentity{RegNumber: strings.NewReplacer("А", "A", "Х", "X").Replace(reg), FirstName: "Бат", LastName: "Дорж"}, nil
		},
		Provision: func(_ context.Context, identity *kerneleid.EIDIdentity) (string, error) {
			if foldRegNumber(identity.RegNumber) != inviteeReg {
				t.Errorf("provisioned %q", identity.RegNumber)
			}
			return invitee, nil
		},
	})

	call := func(caller, method, path, body string) *httptest.ResponseRecorder {
		t.Helper()
		router := chi.NewRouter()
		router.Use(func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				c := nexus.WithWorkspaceID(r.Context(), orgID)
				c = nexus.WithUser(c, nexus.UserClaims{UserID: caller, WorkspaceID: orgID})
				next.ServeHTTP(w, r.WithContext(c))
			})
		})
		h.RootRoutes(router)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
		return rec
	}
	isAdmin := func(userID string) bool {
		t.Helper()
		var admin bool
		if err := pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM workspace.memberships m
			JOIN workspace.membership_roles mr ON mr.membership_id = m.id
			JOIN workspace.roles r ON r.id = mr.role_id AND r.code = 'admin'
			WHERE m.tenant_id = $1 AND m.user_id = $2 AND m.active)`, orgID, userID).Scan(&admin); err != nil {
			t.Fatal(err)
		}
		return admin
	}
	expect := func(rec *httptest.ResponseRecorder, status int, contains string) {
		t.Helper()
		if rec.Code != status || !strings.Contains(rec.Body.String(), contains) {
			t.Fatalf("got %d %s, want %d containing %q", rec.Code, rec.Body.String(), status, contains)
		}
	}

	expect(call(staff, http.MethodPost, "/organisation/admins", `{"reg_number":"`+inviteeReg+`"}`), http.StatusForbidden, "root")

	// Itself, typed in Latin lookalikes (Y→У, B→В).
	expect(call(root, http.MethodPost, "/organisation/admins", `{"reg_number":" yb`+digits+` "}`), http.StatusOK, `"completed"`)
	if !isAdmin(root) {
		t.Fatal("the root asked for itself and is not an administrator")
	}

	// Somebody else approves on their phone.
	expect(call(root, http.MethodPost, "/organisation/admins", `{"reg_number":"`+inviteeReg+`"}`), http.StatusAccepted, `"verification_code":"1234"`)
	session := "s-" + inviteeReg + "-" + suffix
	expect(call(root, http.MethodGet, "/organisation/admins/invitations/"+session, ""), http.StatusOK, `"pending"`)
	if isAdmin(invitee) {
		t.Fatal("made administrator before approving")
	}
	expect(call(root, http.MethodPost, "/organisation/admins", `{"reg_number":"АВ`+digits+`"}`), http.StatusAccepted, `"pending"`)
	pollState = "COMPLETE"
	expect(call(root, http.MethodGet, "/organisation/admins/invitations/s-АВ"+digits+"-"+suffix, ""), http.StatusConflict, "not the one invited")
	expect(call(root, http.MethodGet, "/organisation/admins/invitations/"+session, ""), http.StatusOK, `"user_id":"`+invitee+`"`)
	if !isAdmin(invitee) {
		t.Fatal("the invitee approved and is not an administrator")
	}
	expect(call(staff, http.MethodGet, "/organisation/admins/invitations/"+session, ""), http.StatusForbidden, "root")
	expect(call(root, http.MethodGet, "/organisation/admins/invitations/nope", ""), http.StatusNotFound, "")
	expect(call(root, http.MethodGet, "/organisation/admins", ""), http.StatusOK, invitee)

	expect(call(root, http.MethodDelete, "/organisation/admins/"+invitee, ""), http.StatusOK, "removed")
	if isAdmin(invitee) {
		t.Fatal("the administrator role was not taken back")
	}
	expect(call(root, http.MethodDelete, "/organisation/admins/"+invitee, ""), http.StatusNotFound, "")
}
