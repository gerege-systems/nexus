/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Мэдээлэл ба хуваалцалт» end to end over a guarded pool.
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
		VALUES ($1::uuid, $2, $3, $4, 'Бат', 'Дорж', '{"first_name":"Бат","last_name":"Дорж","birth_date":"1990-05-01","gender":"M","ge_id":4242,"certificate_serial":"0A1B","nationality":"mng"}')`,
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
	w.exec(`INSERT INTO workspace.tenant_profiles (tenant_id, legal_name, registration_number, admin_unit_code) VALUES ($1::uuid, 'Тест ХХК', '1234567', '1122')
		ON CONFLICT (tenant_id) DO UPDATE SET legal_name = EXCLUDED.legal_name, registration_number = EXCLUDED.registration_number,
		admin_unit_code = EXCLUDED.admin_unit_code`, org)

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
	if code := set(admin, org, "org.director.name", "Гараар"); code != http.StatusBadRequest {
		t.Errorf("typing the director's name, which only e-ID fills: %d, want 400", code)
	}
	if code := set(admin, org, "org.vat_payer", "Магадгүй"); code != http.StatusBadRequest {
		t.Errorf("a value outside the options: %d, want 400", code)
	}
	// A list with «Бусад» takes what it has not, typed (the legal form: ХХК, ХК … Бусад).
	if code := set(admin, org, "org.legal_form", "Түншлэл"); code != http.StatusNoContent {
		t.Errorf("a value typed for «Бусад»: %d, want 204", code)
	}
	if code := set(admin, org, "org.contact_person.email", "not-an-email"); code != http.StatusBadRequest {
		t.Errorf("an email that is not one: %d, want 400", code)
	}
	code, got := w.values(admin, org, "/profile-details/mine")
	if code != http.StatusOK || got["org.legal_name"].Value != "Тест ХХК" || got["org.legal_name"].Source != "eid" ||
		got["org.bank.account"].Value != "5000123456" || got["org.bank.account"].Source != "self" ||
		got["org.address.admin_code"].Value != "1122" {
		t.Errorf("the organisation's details: %d %+v", code, got)
	}

	user, home := w.person()
	if code := set(user, home, "person.address.line", "Энхтайваны өргөн чөлөө 1"); code != http.StatusNoContent {
		t.Fatalf("a person filling their address: %d", code)
	}
	if code := set(user, home, "person.address.admin_code", "112215"); code != http.StatusNoContent {
		t.Errorf("a bag's code: %d", code)
	}
	if code := set(user, home, "person.address.admin_code", "11221"); code != http.StatusBadRequest {
		t.Errorf("a code of five digits: %d, want 400", code)
	}
	if code := set(user, home, "person.reg_number", "АА00000000"); code != http.StatusBadRequest {
		t.Errorf("a person overwriting their e-ID register number: %d, want 400", code)
	}
	_, mine := w.values(user, home, "/profile-details/mine")
	if !mine["person.birth_date"].Verified || mine["person.birth_date"].Value != "1990-05-01" || mine["person.gender"].Value != "Эрэгтэй" ||
		mine["person.ge_id"].Value != "4242" || mine["person.eid_certificate"].Value != "0A1B" || !mine["person.civil_id"].Verified ||
		mine["person.nationality"].Value != "Монгол" || !mine["person.nationality"].Verified {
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
	Shared []string `json:"shared"`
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
		map[string]any{"owner_id": home, "fields": []string{"person.reg_number", "person.bank.account", "person.profession"}, "purpose": "Ажлын гэрээ", "days": 30}, &req); code != http.StatusCreated {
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
	// Nothing is approved while something asked is empty (the profession): filled in, it is.
	if code := w.do(user, home, http.MethodPost, "/profile-details/shares/"+req.ID+"/approve", nil, nil); code != http.StatusBadRequest {
		t.Fatalf("approve with the profession empty: %d, want 400", code)
	}
	if code := w.do(user, home, http.MethodPut, "/profile-details/mine", map[string]string{"code": "person.profession", "value": "Инженер"}, nil); code != http.StatusNoContent {
		t.Fatalf("fill the profession: %d", code)
	}
	if code := w.do(user, home, http.MethodPost, "/profile-details/shares/"+req.ID+"/approve", nil, nil); code != http.StatusNoContent {
		t.Fatalf("approve: %d", code)
	}
	code, got := w.values(admin, org, "/profile-details/shares/"+req.ID+"/values")
	if code != http.StatusOK || got["person.bank.account"].Value != "123" || got["person.profession"].Value != "Инженер" {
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

// An address, a bank account, a job or an emergency contact holds up to three
// entries; the active one (1) is what everything reads, and making another
// active swaps them.
func TestTheActiveEntryIsWhatIsRead(t *testing.T) {
	w := newWorld(t)
	user, home := w.person()
	put := func(code, v string, entry int) int {
		return w.do(user, home, http.MethodPut, "/profile-details/mine", map[string]any{"code": code, "value": v, "entry": entry}, nil)
	}
	if code := put("person.bank.account", "111", 1); code != http.StatusNoContent {
		t.Fatalf("entry 1: %d", code)
	}
	if code := put("person.bank.account", "222", 2); code != http.StatusNoContent {
		t.Fatalf("entry 2: %d", code)
	}
	if code := put("person.profession", "x", 4); code != http.StatusBadRequest {
		t.Errorf("a fourth entry: %d, want 400", code)
	}
	if code := put("person.nationality", "MN", 2); code != http.StatusBadRequest {
		t.Errorf("a second entry of a single detail: %d, want 400", code)
	}
	if _, got := w.values(user, home, "/profile-details/mine"); got["person.bank.account"].Value != "111" {
		t.Errorf("before: %+v, want the first", got["person.bank.account"])
	}
	if code := w.do(user, home, http.MethodPost, "/profile-details/entries/active", map[string]any{"category": "bank", "entry": 2}, nil); code != http.StatusNoContent {
		t.Fatalf("make active: %d", code)
	}
	if _, got := w.values(user, home, "/profile-details/mine"); got["person.bank.account"].Value != "222" {
		t.Errorf("after: %+v, want the second, now active", got["person.bank.account"])
	}
	if code := w.do(user, home, http.MethodPost, "/profile-details/entries/remove", map[string]any{"category": "bank", "entry": 1}, nil); code != http.StatusNoContent {
		t.Fatalf("remove: %d", code)
	}
	var entries struct {
		Entries []struct {
			Code  string `json:"code"`
			Entry int    `json:"entry"`
			Value string `json:"value"`
		} `json:"entries"`
	}
	w.do(user, home, http.MethodGet, "/profile-details/entries", nil, &entries)
	if len(entries.Entries) != 1 || entries.Entries[0].Entry != 1 || entries.Entries[0].Value != "111" {
		t.Errorf("after removing the active one: %+v, want the other moved up to 1", entries.Entries)
	}
}

// A custom field is defined by whoever names it first; the same name on the
// same side is the same code for the next one, and it is filled in like any.
func TestTheFirstToNameACustomFieldDefinesIt(t *testing.T) {
	w := newWorld(t)
	one, oneHome := w.person()
	two, twoHome := w.person()
	label := "Цусны бүлэг " + suffix()[:4]
	var first, second struct {
		Code    string `json:"code"`
		Created bool   `json:"created"`
	}
	if code := w.do(one, oneHome, http.MethodPost, "/profile-details/fields",
		map[string]any{"label": label, "kind": "select", "options": []string{"I", "II", "III", "IV"}}, &first); code != http.StatusCreated || !first.Created {
		t.Fatalf("define: %d %+v", code, first)
	}
	t.Cleanup(func() { w.exec(`DELETE FROM registry.profile_fields WHERE code = $1`, first.Code) })
	if code := w.do(two, twoHome, http.MethodPost, "/profile-details/fields",
		map[string]any{"label": strings.ToUpper(label), "kind": "text"}, &second); code != http.StatusOK || second.Code != first.Code {
		t.Fatalf("the same name again: %d %+v, want %s", code, second, first.Code)
	}
	if code := w.do(two, twoHome, http.MethodPut, "/profile-details/mine", map[string]string{"code": first.Code, "value": "II"}, nil); code != http.StatusNoContent {
		t.Fatalf("fill it: %d", code)
	}
	if _, got := w.values(two, twoHome, "/profile-details/mine"); got[first.Code].Value != "II" {
		t.Errorf("the custom value: %+v", got[first.Code])
	}
	if code := w.do(two, twoHome, http.MethodPost, "/profile-details/fields", map[string]any{"label": "x", "kind": "text"}, nil); code != http.StatusBadRequest {
		t.Errorf("a one-letter name: %d, want 400", code)
	}
}

// The organisation's signatories are who e-ID names for its register, never typed: a person's
// representations are recorded as e-ID reads them, and the director fills from the founder's e-ID.
func TestSignatoriesAndTheDirectorComeFromEID(t *testing.T) {
	w := newWorld(t)
	org := w.org()
	user, _ := w.person()
	register := "9" + suffix()[:6]
	w.exec(`UPDATE registry.tenants SET founded_by = $2::uuid WHERE id = $1::uuid`, org, user)
	w.exec(`INSERT INTO workspace.tenant_profiles (tenant_id, registration_number) VALUES ($1::uuid, $2)
		ON CONFLICT (tenant_id) DO UPDATE SET registration_number = EXCLUDED.registration_number`, org, register)

	ctx := context.Background()
	tx, err := w.plain.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SELECT set_config('app.current_user', $1, true)`, user); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SELECT registry.record_my_representations($1::jsonb)`,
		`[{"register":"`+register+`","role":"ceo","role_label":"Гүйцэтгэх захирал","right_type":"ADMIN","source":"REGISTRY"},
		  {"register":"0000001","role":"ceo","valid_to":"2000-01-01T00:00:00Z"}]`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SELECT registry.set_director_from_eid($1::uuid, 'Гүйцэтгэх захирал')`, org); err != nil {
		t.Fatal(err)
	}
	got := map[string]string{}
	rows, err := tx.Query(ctx, `SELECT code, value, verified FROM registry.profile_of($1::uuid)`, org)
	if err != nil {
		t.Fatal(err)
	}
	vouched := false
	for rows.Next() {
		var code, value string
		var verified bool
		if err := rows.Scan(&code, &value, &verified); err != nil {
			t.Fatal(err)
		}
		got[code] = value
		if code == "org.signatories" {
			vouched = verified
		}
	}
	if got["org.signatories"] != "Дорж Бат — Гүйцэтгэх захирал" || !vouched {
		t.Errorf("signatories: %q (vouched %v), want the founder from e-ID", got["org.signatories"], vouched)
	}
	if got["org.director.name"] != "Дорж Бат" || got["org.director.position"] != "Гүйцэтгэх захирал" || got["org.director.reg_number"] == "" {
		t.Errorf("director: %+v", got)
	}
}

// Who asks for another's details gives their own (00215): approved, the asker's same kind of details are
// shared back for as long, and ending either side ends both.
func TestWhoAsksGivesTheirOwnBack(t *testing.T) {
	w := newWorld(t)
	org := w.org()
	admin := w.staff(org, "admin")
	user, home := w.person()
	w.exec(`INSERT INTO registry.partnerships (requester_id, addressee_id, status) VALUES ($1::uuid, $2::uuid, 'active')`, org, home)
	// The organisation has its register and account filled in, not its bank's name: that is not given back.
	w.exec(`UPDATE workspace.tenant_profiles SET registration_number = '6235972', phone = '' WHERE tenant_id = $1::uuid`, org)
	if c := w.do(admin, org, http.MethodPut, "/profile-details/mine", map[string]string{"code": "org.bank.account", "value": "5001234567"}, nil); c != http.StatusNoContent {
		t.Fatalf("fill the account: %d", c)
	}

	var req struct {
		ID string `json:"id"`
	}
	if code := w.do(admin, org, http.MethodPost, "/profile-details/shares",
		map[string]any{"owner_id": home, "fields": []string{"person.reg_number", "person.bank.name", "person.bank.account"}, "purpose": "Ажлын гэрээ", "days": 30}, &req); code != http.StatusCreated {
		t.Fatalf("request: %d", code)
	}
	var mine struct {
		Shares []share `json:"shares"`
	}
	// Asked, nothing is given yet.
	w.do(user, home, http.MethodGet, "/profile-details/shares", nil, &mine)
	if len(mine.Shares) != 1 {
		t.Fatalf("before an answer: %+v, want the request alone", mine.Shares)
	}
	for code, v := range map[string]string{"person.bank.name": "Хаан банк", "person.bank.account": "123"} {
		if c := w.do(user, home, http.MethodPut, "/profile-details/mine", map[string]string{"code": code, "value": v}, nil); c != http.StatusNoContent {
			t.Fatalf("fill %s: %d", code, c)
		}
	}
	if code := w.do(user, home, http.MethodPost, "/profile-details/shares/"+req.ID+"/approve", nil, nil); code != http.StatusNoContent {
		t.Fatalf("approve: %d", code)
	}
	w.do(user, home, http.MethodGet, "/profile-details/shares", nil, &mine)
	var back share
	for _, s := range mine.Shares {
		if s.ID != req.ID {
			back = s
		}
	}
	// The register is open (migration 00220): not asked, so not given back either.
	want := map[string]bool{"org.bank.account": true}
	if back.Status != "approved" || len(back.Fields) != len(want) {
		t.Fatalf("shared back: %+v, want the organisation's %v", back, want)
	}
	for _, f := range back.Fields {
		if !want[f] {
			t.Errorf("shared back %s, not asked's counterpart", f)
		}
	}
	if code, _ := w.values(user, home, "/profile-details/shares/"+back.ID+"/values"); code != http.StatusOK {
		t.Errorf("the person reads the organisation's: %d, want 200", code)
	}

	// The asker ends theirs: the one they were given ends too.
	if code := w.do(admin, org, http.MethodDelete, "/profile-details/shares/"+back.ID, nil, nil); code != http.StatusNoContent {
		t.Fatalf("end the one given back: %d", code)
	}
	if code, _ := w.values(admin, org, "/profile-details/shares/"+req.ID+"/values"); code != http.StatusForbidden {
		t.Errorf("reading the person's after giving theirs up: %d, want 403", code)
	}
}

// The chat's card: the owner shares field by field, the asker reads only those, all shared is approved.
func TestARequestIsAnsweredFieldByField(t *testing.T) {
	w := newWorld(t)
	org := w.org()
	admin := w.staff(org, "admin")
	user, home := w.person()
	w.exec(`INSERT INTO registry.partnerships (requester_id, addressee_id, status) VALUES ($1::uuid, $2::uuid, 'active')`, org, home)
	for code, v := range map[string]string{"person.bank.account": "123", "person.profession": "Инженер"} {
		if c := w.do(user, home, http.MethodPut, "/profile-details/mine", map[string]string{"code": code, "value": v}, nil); c != http.StatusNoContent {
			t.Fatalf("fill %s: %d", code, c)
		}
	}
	var req struct {
		ID string `json:"id"`
	}
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares",
		map[string]any{"owner_id": home, "fields": []string{"person.bank.account", "person.profession"}, "purpose": "Ажлын гэрээ"}, &req); c != http.StatusCreated {
		t.Fatalf("request: %d", c)
	}
	if c, _ := w.values(admin, org, "/profile-details/shares/"+req.ID+"/values"); c != http.StatusForbidden {
		t.Errorf("read before anything is shared: %d, want 403", c)
	}
	// The asker cannot share the owner's.
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares/"+req.ID+"/share", map[string]any{"codes": []string{"person.bank.account"}}, nil); c == http.StatusNoContent {
		t.Fatal("the asker shared the owner's details")
	}
	if c := w.do(user, home, http.MethodPost, "/profile-details/shares/"+req.ID+"/share", map[string]any{"codes": []string{"person.bank.account", "person.phone"}}, nil); c != http.StatusNoContent {
		t.Fatalf("share one: %d", c)
	}
	c, got := w.values(admin, org, "/profile-details/shares/"+req.ID+"/values")
	if c != http.StatusOK || got["person.bank.account"].Value != "123" || len(got) != 1 {
		t.Fatalf("one shared: %d %v, want the account alone (not what was not asked)", c, got)
	}
	var theirs struct {
		Shares []share `json:"shares"`
	}
	w.do(admin, org, http.MethodGet, "/profile-details/shares", nil, &theirs)
	if len(theirs.Shares) != 1 || theirs.Shares[0].Status != "pending" || len(theirs.Shares[0].Shared) != 1 {
		t.Fatalf("after one: %+v, want pending with one shared", theirs.Shares)
	}
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares/"+req.ID+"/remind", nil, nil); c != http.StatusNoContent {
		t.Errorf("remind a waiting request: %d", c)
	}
	if c := w.do(user, home, http.MethodPost, "/profile-details/shares/"+req.ID+"/share", map[string]any{"codes": []string{"person.profession"}}, nil); c != http.StatusNoContent {
		t.Fatalf("share the rest: %d", c)
	}
	w.do(admin, org, http.MethodGet, "/profile-details/shares", nil, &theirs)
	for _, s := range theirs.Shares {
		if s.ID == req.ID && (s.Status != "approved" || len(s.Shared) != 2) {
			t.Fatalf("all shared: %+v, want approved with both", s)
		}
	}
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares/"+req.ID+"/remind", nil, nil); c != http.StatusNotFound {
		t.Errorf("remind an answered request: %d, want 404", c)
	}
}

// Open details are never asked for: not in a bundle, and a request for them alone is refused.
func TestOpenDetailsAreNeverAsked(t *testing.T) {
	w := newWorld(t)
	org := w.org()
	admin := w.staff(org, "admin")
	_, home := w.person()
	w.exec(`INSERT INTO registry.partnerships (requester_id, addressee_id, status) VALUES ($1::uuid, $2::uuid, 'active')`, org, home)
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares",
		map[string]any{"owner_id": home, "fields": []string{"person.surname", "person.reg_number"}, "purpose": "Ажлын гэрээ"}, nil); c == http.StatusCreated {
		t.Fatal("a request for open details alone was taken")
	}
	var req struct {
		ID string `json:"id"`
	}
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares",
		map[string]any{"owner_id": home, "bundle": "contract", "purpose": "Ажлын гэрээ"}, &req); c != http.StatusCreated {
		t.Fatalf("request the bundle: %d", c)
	}
	var theirs struct {
		Shares []share `json:"shares"`
	}
	w.do(admin, org, http.MethodGet, "/profile-details/shares", nil, &theirs)
	for _, f := range theirs.Shares[0].Fields {
		if f == "person.surname" || f == "person.reg_number" || f == "person.birth_date" {
			t.Errorf("the bundle asked for %s, an open detail", f)
		}
	}
}

// One request waits at a time: the next is refused until the first is answered (migration 00222).
func TestTheNextRequestWaitsForTheFirst(t *testing.T) {
	w := newWorld(t)
	org := w.org()
	admin := w.staff(org, "admin")
	user, home := w.person()
	w.exec(`INSERT INTO registry.partnerships (requester_id, addressee_id, status) VALUES ($1::uuid, $2::uuid, 'active')`, org, home)
	ask := map[string]any{"owner_id": home, "bundle": "contract", "purpose": "Ажлын гэрээ"}
	var req struct {
		ID string `json:"id"`
	}
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares", ask, &req); c != http.StatusCreated {
		t.Fatalf("the first request: %d", c)
	}
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares", ask, nil); c != http.StatusConflict {
		t.Fatalf("a second request while the first waits: %d, want 409", c)
	}
	if c := w.do(user, home, http.MethodPost, "/profile-details/shares/"+req.ID+"/decline", nil, nil); c != http.StatusNoContent {
		t.Fatalf("decline: %d", c)
	}
	if c := w.do(admin, org, http.MethodPost, "/profile-details/shares", ask, nil); c != http.StatusCreated {
		t.Fatalf("asking again once answered: %d", c)
	}
}
