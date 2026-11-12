/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Профайлын дэлгэрэнгүй» end to end over a guarded pool.
 */

package profiledetail_test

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
	personplane "github.com/gerege-systems/nexus/backend/internal/workspace/person"
	"github.com/gerege-systems/nexus/backend/internal/workspace/profiledetail"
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
	r := chi.NewRouter()
	profiledetail.New(guarded, personplane.AsNotifier(personplane.New(guarded))).Routes(r)
	return &world{t: t, plain: plain, api: r}
}

func suffix() string { return strings.ReplaceAll(uuid.NewString(), "-", "")[:12] }

func (w *world) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.plain.Exec(context.Background(), sql, args...); err != nil {
		w.t.Fatal(err)
	}
}

// person makes a user, their home and an e-ID record.
func (w *world) person() (user, home string) {
	w.t.Helper()
	ctx := context.Background()
	s := suffix()
	if err := w.plain.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x',$2) RETURNING id::text`,
		"pd-"+s+"@example.mn", "Хүн "+s).Scan(&user); err != nil {
		w.t.Fatal(err)
	}
	if err := w.plain.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name, kind, owner_user_id) VALUES ($1, $1, 'personal', $2::uuid) RETURNING id::text`,
		"pd-home-"+s, user).Scan(&home); err != nil {
		w.t.Fatal(err)
	}
	w.exec(`INSERT INTO registry.user_eid_identities (user_id, civil_id, reg_number, person_etsi, given_name, surname, claims)
		VALUES ($1::uuid, $2, $3, $4, 'Бат', 'Дорж', '{"first_name":"Бат","last_name":"Дорж","birth_date":"1990-05-01","gender":"M","ge_id":4242,"certificate_serial":"0A1B"}')`,
		user, "CID-"+s, "УБ"+s[:8], "PNOMN-"+s)
	w.t.Cleanup(func() {
		_, _ = w.plain.Exec(ctx, `DELETE FROM registry.tenants WHERE id=$1::uuid`, home)
		_, _ = w.plain.Exec(ctx, `DELETE FROM registry.users WHERE id=$1::uuid`, user)
	})
	return user, home
}

func (w *world) org() string {
	w.t.Helper()
	var id string
	if err := w.plain.QueryRow(context.Background(), `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"pd-org-"+suffix()).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	w.t.Cleanup(func() {
		_, _ = w.plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1::uuid`, id)
	})
	return id
}

func (w *world) staff(org, role string) string {
	w.t.Helper()
	user, _ := w.person()
	var membership string
	if err := w.plain.QueryRow(context.Background(), `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid,$2::uuid) RETURNING id::text`,
		org, user).Scan(&membership); err != nil {
		w.t.Fatal(err)
	}
	if role != "user" {
		w.exec(`INSERT INTO workspace.membership_roles (membership_id, role_id) SELECT $1::uuid, id FROM workspace.roles WHERE tenant_id = $2::uuid AND code = $3`,
			membership, org, role)
	}
	return user
}

func (w *world) do(user, tenant, method, path string, body, out any) int {
	w.t.Helper()
	raw := []byte(nil)
	if body != nil {
		raw, _ = json.Marshal(body)
	}
	ctx := nexus.WithUser(context.Background(), nexus.UserClaims{UserID: user, WorkspaceID: tenant})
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

type value struct {
	Code     string `json:"code"`
	Value    string `json:"value"`
	Verified bool   `json:"verified"`
	Source   string `json:"source"`
}

func (w *world) values(user, tenant, path string) (int, map[string]value) {
	w.t.Helper()
	var out struct {
		Values []value `json:"values"`
	}
	code := w.do(user, tenant, http.MethodGet, path, nil, &out)
	got := map[string]value{}
	for _, v := range out.Values {
		got[v.Code] = v
	}
	return code, got
}

func TestOneCodeReadsEverySource(t *testing.T) {
	w := newWorld(t)
	org := w.org()
	admin, member := w.staff(org, "admin"), w.staff(org, "user")
	w.exec(`INSERT INTO workspace.tenant_profiles (tenant_id, legal_name, registration_number) VALUES ($1::uuid, 'Тест ХХК', '1234567')
		ON CONFLICT (tenant_id) DO UPDATE SET legal_name = EXCLUDED.legal_name, registration_number = EXCLUDED.registration_number`, org)

	set := func(user, tenant, code, v string) int {
		return w.do(user, tenant, http.MethodPut, "/profile-details/mine", map[string]string{"code": code, "value": v}, nil)
	}
	if code := set(admin, org, "org.bank.account", "5000123456"); code != http.StatusNoContent {
		t.Fatalf("the admin filling the bank account: %d", code)
	}
	if code := set(member, org, "org.bank.account", "1"); code != http.StatusForbidden {
		t.Errorf("a plain member filling it: %d, want 403", code)
	}
	if code := set(admin, org, "org.legal_name", "Өөр"); code != http.StatusBadRequest {
		t.Errorf("filling a code the organisation profile owns: %d, want 400", code)
	}
	if code := set(admin, org, "org.vat_payer", "Магадгүй"); code != http.StatusBadRequest {
		t.Errorf("a value outside the options: %d, want 400", code)
	}
	if code := set(admin, org, "org.contact_person.email", "not-an-email"); code != http.StatusBadRequest {
		t.Errorf("an email that is not one: %d, want 400", code)
	}
	code, got := w.values(admin, org, "/profile-details/mine")
	if code != http.StatusOK || got["org.legal_name"].Value != "Тест ХХК" || got["org.legal_name"].Source != "org_profile" ||
		got["org.bank.account"].Value != "5000123456" || got["org.bank.account"].Source != "self" {
		t.Errorf("the organisation's details: %d %+v", code, got)
	}

	user, home := w.person()
	if code := set(user, home, "person.address.line", "Энхтайваны өргөн чөлөө 1"); code != http.StatusNoContent {
		t.Fatalf("a person filling their address: %d", code)
	}
	if code := set(user, home, "person.reg_number", "АА00000000"); code != http.StatusBadRequest {
		t.Errorf("a person overwriting their e-ID register number: %d, want 400", code)
	}
	_, mine := w.values(user, home, "/profile-details/mine")
	if !mine["person.birth_date"].Verified || mine["person.birth_date"].Value != "1990-05-01" || mine["person.gender"].Value != "Эрэгтэй" ||
		mine["person.ge_id"].Value != "4242" || mine["person.eid_certificate"].Value != "0A1B" || !mine["person.civil_id"].Verified {
		t.Errorf("the e-ID details: %+v", mine)
	}
	// Their own details follow them into any workspace, to fill a form there.
	if _, me := w.values(user, org, "/profile-details/me"); me["person.address.line"].Value == "" {
		t.Errorf("/me from another workspace: %+v, want the person's own", me)
	}
}

type share struct {
	ID     string   `json:"id"`
	Fields []string `json:"fields"`
	Status string   `json:"status"`
	Reads  int      `json:"reads"`
}

func TestAPartnerReadsWhatWasSharedAndTheOwnerSeesIt(t *testing.T) {
	w := newWorld(t)
	org := w.org()
	admin := w.staff(org, "admin")
	user, home := w.person()
	w.exec(`INSERT INTO registry.partnerships (requester_id, addressee_id, status) VALUES ($1::uuid, $2::uuid, 'active')`, org, home)
	if code := w.do(user, home, http.MethodPut, "/profile-details/mine", map[string]string{"code": "person.bank.account", "value": "123"}, nil); code != http.StatusNoContent {
		t.Fatalf("fill: %d", code)
	}

	var req struct {
		ID string `json:"id"`
	}
	if code := w.do(admin, org, http.MethodPost, "/profile-details/shares",
		map[string]any{"owner_id": home, "bundle": "contract", "purpose": "Ажлын гэрээ", "days": 30}, &req); code != http.StatusCreated {
		t.Fatalf("request: %d", code)
	}
	var theirs struct {
		Shares []share `json:"shares"`
	}
	w.do(user, home, http.MethodGet, "/profile-details/shares", nil, &theirs)
	if len(theirs.Shares) != 1 || theirs.Shares[0].Status != "pending" {
		t.Fatalf("the person's requests: %+v", theirs.Shares)
	}
	for _, f := range theirs.Shares[0].Fields {
		if !strings.HasPrefix(f, "person.") {
			t.Errorf("a person was asked for %s, an organisation's field", f)
		}
	}
	if code, _ := w.values(admin, org, "/profile-details/shares/"+req.ID+"/values"); code != http.StatusForbidden {
		t.Errorf("reading before the owner answers: %d, want 403", code)
	}
	if code := w.do(user, home, http.MethodPost, "/profile-details/shares/"+req.ID+"/approve", nil, nil); code != http.StatusNoContent {
		t.Fatalf("approve: %d", code)
	}
	code, got := w.values(admin, org, "/profile-details/shares/"+req.ID+"/values")
	if code != http.StatusOK || got["person.bank.account"].Value != "123" || !got["person.reg_number"].Verified {
		t.Fatalf("the partner reads: %d %+v", code, got)
	}
	if _, ok := got["person.emergency.phone"]; ok {
		t.Errorf("a field outside the bundle came back")
	}
	var log struct {
		Reads []struct {
			Fields int `json:"fields"`
		} `json:"reads"`
	}
	if code := w.do(user, home, http.MethodGet, "/profile-details/shares/"+req.ID+"/log", nil, &log); code != http.StatusOK || len(log.Reads) != 1 {
		t.Errorf("the owner's access log: %d %+v, want one read", code, log)
	}

	// Revoked, it is read no more.
	if code := w.do(user, home, http.MethodDelete, "/profile-details/shares/"+req.ID, nil, nil); code != http.StatusNoContent {
		t.Fatalf("revoke: %d", code)
	}
	if code, _ := w.values(admin, org, "/profile-details/shares/"+req.ID+"/values"); code != http.StatusForbidden {
		t.Errorf("reading after revoking: %d, want 403", code)
	}

	// Only a partner asks.
	stranger := w.org()
	strangerAdmin := w.staff(stranger, "admin")
	if code := w.do(strangerAdmin, stranger, http.MethodPost, "/profile-details/shares",
		map[string]any{"owner_id": home, "bundle": "contact", "purpose": "Танилцъя"}, nil); code != http.StatusNotFound {
		t.Errorf("a stranger asking: %d, want 404", code)
	}
}

// tenant_isolation on profile_values, read as the role it is written for.
func TestProfileValuesAreTheirTenantsAlone(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	user, home := w.person()
	other, otherHome := w.person()
	if code := w.do(user, home, http.MethodPut, "/profile-details/mine", map[string]string{"code": "person.profession", "value": "Инженер"}, nil); code != http.StatusNoContent {
		t.Fatalf("fill: %d", code)
	}
	seen := func(u, tenant string) int {
		tx, err := w.plain.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
			t.Fatal(err)
		}
		if _, err := tx.Exec(ctx, `SELECT set_config('app.current_user', $1, true), set_config('app.current_tenant', $2, true)`, u, tenant); err != nil {
			t.Fatal(err)
		}
		var n int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM workspace.profile_values WHERE tenant_id = $1::uuid`, home).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if n := seen(user, home); n != 1 {
		t.Errorf("the owner reads %d rows, want 1", n)
	}
	if n := seen(other, otherHome); n != 0 {
		t.Errorf("someone else reads %d rows straight, want 0", n)
	}
}
