/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Who an organisation's services are for, end to end over a guarded pool.
 */

package offerings_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/access"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/offerings"
	personplane "github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

type world struct {
	t     *testing.T
	plain *pgxpool.Pool
	api   http.Handler
}

func newWorld(t *testing.T) *world {
	t.Helper()
	plain := testutil.DB(t)
	cfg, err := pgxpool.ParseConfig(testutil.DSN(t))
	if err != nil {
		t.Fatal(err)
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	guarded, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(guarded.Close)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := guard.Probe(ctx, guarded); err != nil {
		t.Fatal(err)
	}
	if !guard.Enabled() {
		testutil.Skip(t, "the test database carries no row-level security policies")
	}
	authn := auth.New(auth.Deps{DB: guarded, Permissions: access.NewSQLPermissionStore(guarded)})
	r := chi.NewRouter()
	offerings.New(guarded, personplane.AsNotifier(personplane.New(guarded))).Routes(r, authn.RequireAdmin)
	return &world{t: t, plain: plain, api: r}
}

func suffix() string { return strings.ReplaceAll(uuid.NewString(), "-", "")[:12] }

func (w *world) person() (user, home string) {
	w.t.Helper()
	ctx := context.Background()
	s := suffix()
	if err := w.plain.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x',$2) RETURNING id::text`,
		"of-"+s+"@example.mn", "Хүн "+s).Scan(&user); err != nil {
		w.t.Fatal(err)
	}
	if err := w.plain.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name, kind, owner_user_id) VALUES ($1, $1, 'personal', $2::uuid) RETURNING id::text`,
		"of-home-"+s, user).Scan(&home); err != nil {
		w.t.Fatal(err)
	}
	w.t.Cleanup(func() {
		_, _ = w.plain.Exec(ctx, `DELETE FROM registry.person_items WHERE user_id=$1::uuid`, user)
		_, _ = w.plain.Exec(ctx, `DELETE FROM registry.tenants WHERE id=$1::uuid`, home)
		_, _ = w.plain.Exec(ctx, `DELETE FROM registry.users WHERE id=$1::uuid`, user)
	})
	return user, home
}

func (w *world) org() string {
	w.t.Helper()
	var id string
	if err := w.plain.QueryRow(context.Background(), `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"of-org-"+suffix()).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	w.t.Cleanup(func() {
		_, _ = w.plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1::uuid`, id)
	})
	return id
}

func (w *world) staff(org, role string) string {
	w.t.Helper()
	ctx := context.Background()
	user, _ := w.person()
	var membership string
	if err := w.plain.QueryRow(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid,$2::uuid) RETURNING id::text`,
		org, user).Scan(&membership); err != nil {
		w.t.Fatal(err)
	}
	if role != "user" {
		if _, err := w.plain.Exec(ctx, `INSERT INTO workspace.membership_roles (membership_id, role_id)
			SELECT $1::uuid, id FROM workspace.roles WHERE tenant_id = $2::uuid AND code = $3`, membership, org, role); err != nil {
			w.t.Fatal(err)
		}
	}
	return user
}

func (w *world) do(user, tenant string, admin bool, method, path string, body, out any) int {
	w.t.Helper()
	raw := []byte(nil)
	if body != nil {
		raw, _ = json.Marshal(body)
	}
	ctx := nexus.WithUser(context.Background(), nexus.UserClaims{UserID: user, WorkspaceID: tenant, IsAdmin: admin})
	ctx = nexus.WithWorkspaceID(ctx, tenant)
	rec := httptest.NewRecorder()
	w.api.ServeHTTP(rec, httptest.NewRequest(method, path, bytes.NewReader(raw)).WithContext(ctx))
	if out != nil && rec.Code < 300 {
		if err := json.Unmarshal(rec.Body.Bytes(), out); err != nil {
			w.t.Fatalf("%s %s: decode %q: %v", method, path, rec.Body.String(), err)
		}
	}
	return rec.Code
}

type offered struct {
	TenantID string `json:"tenant_id"`
	MenuID   string `json:"menu_id"`
	Audience string `json:"audience"`
}

func (w *world) offered(user, tenant string, provider string) map[string]string {
	w.t.Helper()
	var out struct {
		Services []offered `json:"services"`
	}
	if code := w.do(user, tenant, false, http.MethodGet, "/offerings/", nil, &out); code != http.StatusOK {
		w.t.Fatalf("offered: %d", code)
	}
	got := map[string]string{}
	for _, s := range out.Services {
		if s.TenantID == provider {
			got[s.MenuID] = s.Audience
		}
	}
	return got
}

func TestEachServiceIsForItsAudience(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	provider, partner := w.org(), w.org()
	admin, member := w.staff(provider, "admin"), w.staff(provider, "user")
	partnerAdmin := w.staff(partner, "admin")
	stranger, home := w.person()
	if _, err := w.plain.Exec(ctx, `INSERT INTO registry.partnerships (requester_id, addressee_id, status) VALUES ($1::uuid, $2::uuid, 'active')`,
		provider, partner); err != nil {
		t.Fatal(err)
	}

	set := func(menu, audience string) int {
		return w.do(admin, provider, true, http.MethodPut, "/offerings/mine",
			map[string]string{"app_id": "mn.test.app", "menu_id": menu, "audience": audience, "title": "Үйлчилгээ " + menu}, nil)
	}
	if code := set("open", "public"); code != http.StatusNoContent {
		t.Fatalf("set public: %d", code)
	}
	if code := set("close", "partners"); code != http.StatusNoContent {
		t.Fatalf("set partners: %d", code)
	}
	if code := set("inside", "staff"); code != http.StatusNoContent {
		t.Fatalf("set staff: %d", code)
	}
	if code := w.do(member, provider, false, http.MethodPut, "/offerings/mine",
		map[string]string{"app_id": "mn.test.app", "menu_id": "x", "audience": "public", "title": "x"}, nil); code != http.StatusForbidden {
		t.Errorf("a plain member opening a service: %d, want 403", code)
	}

	if got := w.offered(stranger, home, provider); len(got) != 1 || got["open"] != "public" {
		t.Errorf("a stranger sees %v, want only the public one", got)
	}
	if got := w.offered(partnerAdmin, partner, provider); len(got) != 2 || got["close"] != "partners" {
		t.Errorf("a partner sees %v, want the public and the partners' one", got)
	}
	if got := w.offered(admin, provider, provider); len(got) != 0 {
		t.Errorf("the provider sees its own as others' %v, want none", got)
	}

	ask := func(user, tenant, menu string) (int, string) {
		var out struct {
			ID string `json:"id"`
		}
		code := w.do(user, tenant, false, http.MethodPost, "/offerings/requests",
			map[string]string{"tenant_id": provider, "app_id": "mn.test.app", "menu_id": menu, "note": "Цаг авъя"}, &out)
		return code, out.ID
	}
	if code, _ := ask(stranger, home, "close"); code != http.StatusNotFound {
		t.Errorf("a stranger asking for the partners' service: %d, want 404", code)
	}
	code, id := ask(stranger, home, "open")
	if code != http.StatusCreated {
		t.Fatalf("a stranger asking for the public service: %d", code)
	}
	var status, decide string
	if err := w.plain.QueryRow(ctx, `SELECT status, decide FROM registry.person_items WHERE id=$1::uuid AND provider_tenant_id=$2::uuid`,
		id, provider).Scan(&status, &decide); err != nil || status != "PENDING" || decide == "" {
		t.Fatalf("the request: %q %q %v, want pending with a decide link", status, decide, err)
	}

	if code := w.do(member, provider, false, http.MethodPost, "/offerings/requests/"+id+"/decide", map[string]string{"status": "ACCEPTED"}, nil); code != http.StatusNotFound {
		t.Errorf("a plain member deciding: %d, want 404", code)
	}
	if code := w.do(admin, provider, true, http.MethodPost, "/offerings/requests/"+id+"/decide", map[string]string{"status": "ACCEPTED"}, nil); code != http.StatusNoContent {
		t.Fatalf("the admin deciding: %d", code)
	}
	var rings int
	_ = w.plain.QueryRow(ctx, `SELECT count(*) FROM registry.notifications WHERE user_id=$1::uuid AND kind='service_request'`, stranger).Scan(&rings)
	if rings != 1 {
		t.Errorf("the requester told %d times, want 1", rings)
	}
}

// tenant_isolation on service_audience, read as the role it is written for: an organisation reads its
// own rows straight, another one none of them.
func TestOwnServicesShowsTheRowsToTheirOrganisationAlone(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	provider, other := w.org(), w.org()
	admin, outsider := w.staff(provider, "admin"), w.staff(other, "admin")
	if code := w.do(admin, provider, true, http.MethodPut, "/offerings/mine",
		map[string]string{"app_id": "mn.test.app", "menu_id": "m", "audience": "public", "title": "Үйлчилгээ"}, nil); code != http.StatusNoContent {
		t.Fatalf("set: %d", code)
	}
	seen := func(user, tenant string) int {
		tx, err := w.plain.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
			t.Fatal(err)
		}
		if _, err := tx.Exec(ctx, `SELECT set_config('app.current_user', $1, true), set_config('app.current_tenant', $2, true)`, user, tenant); err != nil {
			t.Fatal(err)
		}
		var n int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM registry.service_audience WHERE tenant_id = $1::uuid`, provider).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if n := seen(admin, provider); n != 1 {
		t.Errorf("the provider reads %d rows, want 1", n)
	}
	if n := seen(outsider, other); n != 0 {
		t.Errorf("another organisation reads %d rows straight, want 0", n)
	}
}
