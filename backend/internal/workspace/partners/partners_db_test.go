/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Түнш» end to end over a guarded pool: every request runs as
 * gerege_nexus_tenant with the GUCs dbguard sets, so what these tests see is
 * what the definer functions allow.
 */

package partners_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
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
	"github.com/gerege-systems/nexus/backend/internal/workspace/partners"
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
	r := chi.NewRouter()
	partners.New(guarded, personplane.AsNotifier(personplane.New(guarded))).Routes(r)
	return &world{t: t, plain: plain, api: r}
}

func suffix() string { return strings.ReplaceAll(uuid.NewString(), "-", "")[:12] }

// person makes a user and their home; it returns both.
func (w *world) person(username string) (user, home string) {
	w.t.Helper()
	ctx := context.Background()
	s := suffix()
	var name any
	if username != "" {
		name = username
	}
	if err := w.plain.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name, username) VALUES ($1,'x',$2,$3) RETURNING id::text`,
		"pt-"+s+"@example.mn", "Хүн "+s, name).Scan(&user); err != nil {
		w.t.Fatal(err)
	}
	if err := w.plain.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name, kind, owner_user_id) VALUES ($1, $2, 'personal', $3::uuid) RETURNING id::text`,
		"pt-home-"+s, "Хүн "+s, user).Scan(&home); err != nil {
		w.t.Fatal(err)
	}
	w.t.Cleanup(func() {
		_, _ = w.plain.Exec(ctx, `DELETE FROM registry.tenants WHERE id=$1::uuid`, home)
		_, _ = w.plain.Exec(ctx, `DELETE FROM registry.users WHERE id=$1::uuid`, user)
	})
	return user, home
}

// org makes an organisation; it returns its id and slug.
func (w *world) org() (id, slug string) {
	w.t.Helper()
	slug = "pt-org-" + suffix()
	if err := w.plain.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`, slug).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	w.t.Cleanup(func() {
		_, _ = w.plain.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1::uuid`, id)
	})
	return id, slug
}

// staff makes a member of org holding role ("user" is what every member gets).
func (w *world) staff(org, role string) string {
	w.t.Helper()
	ctx := context.Background()
	user, _ := w.person("")
	var membership string
	if err := w.plain.QueryRow(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid,$2::uuid) RETURNING id::text`,
		org, user).Scan(&membership); err != nil {
		w.t.Fatal(err)
	}
	if role != "user" {
		if _, err := w.plain.Exec(ctx,
			`INSERT INTO workspace.membership_roles (membership_id, role_id)
			 SELECT $1::uuid, id FROM workspace.roles WHERE tenant_id = $2::uuid AND code = $3`,
			membership, org, role); err != nil {
			w.t.Fatal(err)
		}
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

type partner struct {
	ID       string `json:"id"`
	Status   string `json:"status"`
	Outgoing bool   `json:"outgoing"`
	PartyID  string `json:"party_id"`
	Name     string `json:"name"`
	Kind     string `json:"kind"`
	Label    string `json:"label"`
}

func (w *world) list(user, tenant string) []partner {
	w.t.Helper()
	var out struct {
		Partners []partner `json:"partners"`
	}
	if code := w.do(user, tenant, http.MethodGet, "/partners/", nil, &out); code != http.StatusOK {
		w.t.Fatalf("list: %d", code)
	}
	return out.Partners
}

type sent struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

func TestAnOrganisationAndAPersonBecomePartners(t *testing.T) {
	w := newWorld(t)
	org, _ := w.org()
	admin := w.staff(org, "admin")
	citizen, home := w.person("bold" + suffix()[:6])
	var handle string
	_ = w.plain.QueryRow(context.Background(), `SELECT username FROM registry.users WHERE id=$1::uuid`, citizen).Scan(&handle)

	var req sent
	if code := w.do(admin, org, http.MethodPost, "/partners/", map[string]string{"handle": "@" + handle, "note": "Сайн уу"}, &req); code != http.StatusCreated || req.Status != "pending" {
		t.Fatalf("request: %d %+v, want 201 pending", code, req)
	}
	mine := w.list(citizen, home)
	if len(mine) != 1 || mine[0].Outgoing || mine[0].Status != "pending" || mine[0].PartyID != org || mine[0].Kind != "organisation" {
		t.Fatalf("the person's list: %+v, want one incoming request from the organisation", mine)
	}
	var rings int
	_ = w.plain.QueryRow(context.Background(),
		`SELECT count(*) FROM registry.notifications WHERE user_id=$1::uuid AND kind='partner'`, citizen).Scan(&rings)
	if rings != 1 {
		t.Errorf("the person was rung %d times, want 1", rings)
	}

	// Only the addressee answers.
	if code := w.do(admin, org, http.MethodPost, "/partners/"+req.ID+"/accept", nil, nil); code != http.StatusForbidden {
		t.Errorf("the requester accepting its own request: %d, want 403", code)
	}
	if code := w.do(citizen, home, http.MethodPost, "/partners/"+req.ID+"/accept", nil, nil); code != http.StatusNoContent {
		t.Fatalf("accept: %d", code)
	}
	theirs := w.list(admin, org)
	if len(theirs) != 1 || theirs[0].Status != "active" || !theirs[0].Outgoing || theirs[0].Kind != "personal" || theirs[0].Name == "" {
		t.Fatalf("the organisation's list: %+v, want the person, active, with a name", theirs)
	}

	// Either side ends it, and it leaves both lists.
	if code := w.do(citizen, home, http.MethodDelete, "/partners/"+req.ID, nil, nil); code != http.StatusNoContent {
		t.Fatalf("end: %d", code)
	}
	if n := len(w.list(admin, org)); n != 0 {
		t.Errorf("after ending, the organisation still lists %d", n)
	}
}

// A member may be their organisation's partner too: a labour contract is made between them (00214).
func TestAMemberMayBeTheirOrganisationsPartner(t *testing.T) {
	w := newWorld(t)
	org, slug := w.org()
	admin := w.staff(org, "admin")
	employee, home := w.person("")
	if _, err := w.plain.Exec(context.Background(),
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid,$2::uuid)`, org, employee); err != nil {
		t.Fatal(err)
	}
	var req sent
	if code := w.do(employee, home, http.MethodPost, "/partners/", map[string]string{"slug": slug}, &req); code != http.StatusCreated {
		t.Fatalf("an employee asking their own organisation: %d, want 201", code)
	}
	if req.Status == "pending" {
		if code := w.do(admin, org, http.MethodPost, "/partners/"+req.ID+"/accept", nil, nil); code != http.StatusNoContent {
			t.Fatalf("the organisation accepting its employee: %d, want 204", code)
		}
	}
	if mine := w.list(employee, home); len(mine) != 1 || mine[0].Status != "active" || mine[0].PartyID != org {
		t.Fatalf("the employee's list: %+v, want the organisation, active", mine)
	}
}

func TestAskingBackAcceptsAndAPlainMemberOnlyReads(t *testing.T) {
	w := newWorld(t)
	a, aSlug := w.org()
	b, bSlug := w.org()
	aAdmin, bManager, bUser := w.staff(a, "admin"), w.staff(b, "manager"), w.staff(b, "user")

	if code := w.do(bUser, b, http.MethodPost, "/partners/", map[string]string{"slug": aSlug}, nil); code != http.StatusForbidden {
		t.Errorf("a plain member sending a request: %d, want 403", code)
	}
	var first, back sent
	if code := w.do(aAdmin, a, http.MethodPost, "/partners/", map[string]string{"slug": bSlug}, &first); code != http.StatusCreated {
		t.Fatalf("request: %d", code)
	}
	if n := len(w.list(bUser, b)); n != 1 {
		t.Errorf("a plain member sees %d, want the one request", n)
	}
	if code := w.do(bManager, b, http.MethodPost, "/partners/", map[string]string{"slug": aSlug}, &back); code != http.StatusOK ||
		back.ID != first.ID || back.Status != "active" {
		t.Fatalf("asking back: %d %+v, want 200 and the same partnership, active", code, back)
	}

	// A label is the side's own.
	if code := w.do(bManager, b, http.MethodPut, "/partners/"+first.ID+"/label", map[string]string{"label": "Нийлүүлэгч"}, nil); code != http.StatusNoContent {
		t.Fatalf("label: %d", code)
	}
	if got := w.list(bManager, b)[0].Label; got != "Нийлүүлэгч" {
		t.Errorf("b's label: %q", got)
	}
	if got := w.list(aAdmin, a)[0].Label; got != "" {
		t.Errorf("a reads b's label %q, want its own (none)", got)
	}
}

func TestAPersonIsNotFoundByName(t *testing.T) {
	w := newWorld(t)
	org, _ := w.org()
	admin := w.staff(org, "admin")
	if code := w.do(admin, org, http.MethodPost, "/partners/", map[string]string{"handle": "Хүн"}, nil); code != http.StatusNotFound {
		t.Errorf("a name for a handle: %d, want 404", code)
	}
	if code := w.do(admin, org, http.MethodPost, "/partners/", map[string]string{"handle": "x", "slug": "y"}, nil); code != http.StatusBadRequest {
		t.Errorf("both a slug and a handle: %d, want 400", code)
	}
}

func TestAStrangerSeesNothing(t *testing.T) {
	w := newWorld(t)
	a, _ := w.org()
	_, bSlug := w.org()
	aAdmin := w.staff(a, "admin")
	var req sent
	w.do(aAdmin, a, http.MethodPost, "/partners/", map[string]string{"slug": bSlug}, &req)
	stranger, home := w.person("")
	if n := len(w.list(stranger, home)); n != 0 {
		t.Errorf("a stranger lists %d", n)
	}
	if code := w.do(stranger, home, http.MethodDelete, "/partners/"+req.ID, nil, nil); code != http.StatusNotFound {
		t.Errorf("a stranger ending it: %d, want 404", code)
	}
}

// partnership_party, read as the role it is written for: the table read
// straight (not through my_partnerships) shows a row to its parties alone.
func TestPartnershipPartyShowsTheRowToItsPartiesAlone(t *testing.T) {
	w := newWorld(t)
	a, _ := w.org()
	_, bSlug := w.org()
	aAdmin := w.staff(a, "admin")
	var req sent
	if code := w.do(aAdmin, a, http.MethodPost, "/partners/", map[string]string{"slug": bSlug}, &req); code != http.StatusCreated {
		t.Fatalf("request: %d", code)
	}
	stranger, home := w.person("")
	seen := func(user, tenant string) int {
		ctx := context.Background()
		tx, err := w.plain.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
			t.Fatal(err)
		}
		if _, err := tx.Exec(ctx, `SELECT set_config('app.current_user', $1, true), set_config('app.current_tenant', $2, true)`,
			user, tenant); err != nil {
			t.Fatal(err)
		}
		var n int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM registry.partnerships WHERE id = $1::uuid`, req.ID).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if n := seen(aAdmin, a); n != 1 {
		t.Errorf("a party sees %d rows, want 1", n)
	}
	if n := seen(stranger, home); n != 0 {
		t.Errorf("a stranger sees %d rows, want 0", n)
	}
}

// The directory keeps the caller's other organisations (an admin of one may
// partner it with another they belong to) and leaves out the workspace itself.
func TestTheDirectoryFindsOtherOrganisationsNotItself(t *testing.T) {
	w := newWorld(t)
	a, aSlug := w.org()
	b, bSlug := w.org()
	admin := w.staff(a, "admin")
	if _, err := w.plain.Exec(context.Background(),
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid,$2::uuid)`, b, admin); err != nil {
		t.Fatal(err)
	}
	var out struct {
		Organisations []struct {
			Slug string `json:"slug"`
		} `json:"organisations"`
	}
	if code := w.do(admin, a, http.MethodGet, "/partners/directory?q=pt-org-", nil, &out); code != http.StatusOK {
		t.Fatalf("directory: %d", code)
	}
	found := map[string]bool{}
	for _, o := range out.Organisations {
		found[o.Slug] = true
	}
	if !found[bSlug] || found[aSlug] {
		t.Errorf("directory from %s: %v, want %s and not itself", aSlug, found, bSlug)
	}
}

type card struct {
	Name    string `json:"name"`
	Address string `json:"address"`
	Phone   string `json:"phone"`
	Email   string `json:"email"`
}

// Contact details, as LinkedIn shows a connection's: only once the partnership
// is active, an organisation's profile by default, a person's only when they
// choose to share, and never an e-ID placeholder address.
func TestContactsAreSharedOnceActiveAndAsEachSideChooses(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	org, slug := w.org()
	admin := w.staff(org, "admin")
	if _, err := w.plain.Exec(ctx,
		`INSERT INTO workspace.tenant_profiles (tenant_id, phone, email, address_line, district)
		 VALUES ($1::uuid, '+97670000000', 'info@org.mn', 'Энхтайваны өргөн чөлөө 1', 'Сүхбаатар')
		 ON CONFLICT (tenant_id) DO UPDATE SET phone = EXCLUDED.phone, email = EXCLUDED.email,
		   address_line = EXCLUDED.address_line, district = EXCLUDED.district`, org); err != nil {
		t.Fatal(err)
	}
	citizen, home := w.person("")
	if _, err := w.plain.Exec(ctx,
		`UPDATE registry.users SET phone = $2, phone_verified_at = now(), email = $3 WHERE id = $1::uuid`,
		citizen, "+9769"+suffix()[:7], "eid+"+suffix()+"@identity.invalid"); err != nil {
		t.Fatal(err)
	}

	var req sent
	if code := w.do(citizen, home, http.MethodPost, "/partners/", map[string]string{"slug": slug}, &req); code != http.StatusCreated {
		t.Fatalf("request: %d", code)
	}
	if code := w.do(citizen, home, http.MethodGet, "/partners/"+req.ID+"/contact", nil, nil); code != http.StatusNotFound {
		t.Errorf("a pending request's contact: %d, want 404", code)
	}
	if code := w.do(admin, org, http.MethodPost, "/partners/"+req.ID+"/accept", nil, nil); code != http.StatusNoContent {
		t.Fatalf("accept: %d", code)
	}

	var theirs card
	if code := w.do(citizen, home, http.MethodGet, "/partners/"+req.ID+"/contact", nil, &theirs); code != http.StatusOK ||
		theirs.Phone != "+97670000000" || theirs.Email != "info@org.mn" || !strings.Contains(theirs.Address, "Сүхбаатар") {
		t.Fatalf("the organisation's card: %d %+v, want its profile", code, theirs)
	}
	if code := w.do(admin, org, http.MethodGet, "/partners/"+req.ID+"/contact", nil, nil); code != http.StatusNotFound {
		t.Errorf("a person's card before they share: %d, want 404", code)
	}
	if code := w.do(citizen, home, http.MethodPut, "/partners/"+req.ID+"/share", map[string]bool{"share": true}, nil); code != http.StatusNoContent {
		t.Fatalf("share: %d", code)
	}
	var mine card
	if code := w.do(admin, org, http.MethodGet, "/partners/"+req.ID+"/contact", nil, &mine); code != http.StatusOK ||
		mine.Phone == "" || mine.Email != "" {
		t.Errorf("the person's card once shared: %d %+v, want the verified phone and no placeholder email", code, mine)
	}
	if got := w.list(admin, org)[0]; got.Kind != "personal" {
		t.Errorf("list: %+v", got)
	}
}

// The developer organisation (the root tenant) is asked like any other, even
// when it keeps out of the directory; it is not offered to itself.
func TestTheDeveloperOrganisationCanBeAskedEvenWhenClosed(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	var root, rootSlug string
	if err := w.plain.QueryRow(ctx, `SELECT id::text, slug FROM registry.tenants WHERE root`).Scan(&root, &rootSlug); err != nil {
		t.Skip("this database has no developer organisation")
	}
	var policy string
	_ = w.plain.QueryRow(ctx, `SELECT join_policy FROM registry.tenants WHERE id=$1::uuid`, root).Scan(&policy)
	if _, err := w.plain.Exec(ctx, `UPDATE registry.tenants SET join_policy='closed' WHERE id=$1::uuid`, root); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = w.plain.Exec(ctx, `UPDATE registry.tenants SET join_policy=$2 WHERE id=$1::uuid`, root, policy)
	})

	org, _ := w.org()
	admin := w.staff(org, "admin")
	var dev struct {
		ID   string `json:"id"`
		Slug string `json:"slug"`
	}
	if code := w.do(admin, org, http.MethodGet, "/partners/developer", nil, &dev); code != http.StatusOK || dev.ID != root {
		t.Fatalf("developer: %d %+v, want the root %s", code, dev, root)
	}
	var req sent
	if code := w.do(admin, org, http.MethodPost, "/partners/", map[string]string{"slug": dev.Slug}, &req); code != http.StatusCreated {
		t.Fatalf("asking the closed developer organisation: %d, want 201", code)
	}
	t.Cleanup(func() { _, _ = w.plain.Exec(ctx, `DELETE FROM registry.partnerships WHERE id=$1::uuid`, req.ID) })
	if code := w.do(admin, root, http.MethodGet, "/partners/developer", nil, nil); code != http.StatusNotFound {
		t.Errorf("the developer organisation asking for itself: %d, want 404", code)
	}
}

// An organisation that accepts organisations' requests is a partner of one the
// moment it is asked, while a person's waits; only partners.manage sets it.
func TestAnOrganisationTakesRequestsAsItsPolicySays(t *testing.T) {
	w := newWorld(t)
	a, _ := w.org()
	b, bSlug := w.org()
	aAdmin, bManager, bUser := w.staff(a, "admin"), w.staff(b, "manager"), w.staff(b, "user")

	var got struct {
		Policy string `json:"policy"`
	}
	if code := w.do(bUser, b, http.MethodGet, "/partners/policy", nil, &got); code != http.StatusOK || got.Policy != "manual" {
		t.Fatalf("policy as a plain member: %d %+v, want manual", code, got)
	}
	if code := w.do(bUser, b, http.MethodPut, "/partners/policy", map[string]string{"policy": "auto"}, nil); code != http.StatusForbidden {
		t.Errorf("a plain member setting it: %d, want 403", code)
	}
	// Organisations only: a person's request still waits for someone to decide.
	if code := w.do(bManager, b, http.MethodPut, "/partners/policy", map[string]string{"policy": "organisations"}, nil); code != http.StatusNoContent {
		t.Fatalf("the manager setting organisations: %d", code)
	}
	citizen, home := w.person("")
	var fromPerson sent
	if code := w.do(citizen, home, http.MethodPost, "/partners/", map[string]string{"slug": bSlug}, &fromPerson); code != http.StatusCreated || fromPerson.Status != "pending" {
		t.Fatalf("a person asking an organisations-only workspace: %d %+v, want 201 pending", code, fromPerson)
	}
	// A home has no such setting: a person decides for themselves.
	if code := w.do(citizen, home, http.MethodPut, "/partners/policy", map[string]string{"policy": "auto"}, nil); code != http.StatusBadRequest {
		t.Errorf("a home setting a policy: %d, want 400", code)
	}

	var req sent
	if code := w.do(aAdmin, a, http.MethodPost, "/partners/", map[string]string{"slug": bSlug}, &req); code != http.StatusCreated || req.Status != "active" {
		t.Fatalf("asking an auto workspace: %d %+v, want 201 active", code, req)
	}
	if got := w.list(bManager, b); len(got) != 2 {
		t.Errorf("b's list: %+v, want the organisation active and the person pending", got)
	}
	var rings int
	_ = w.plain.QueryRow(context.Background(),
		`SELECT count(*) FROM registry.notifications WHERE user_id=$1::uuid AND kind='partner' AND key LIKE '%:accepted'`, bManager).Scan(&rings)
	if rings != 1 {
		t.Errorf("b's manager told %d times, want 1", rings)
	}
}

// A register number finds either party: a person by the one e-ID vouched for (only a request goes, no name
// comes back), an organisation through the directory by its own.
func TestARegisterNumberFindsAPersonOrAnOrganisation(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	org, _ := w.org()
	admin := w.staff(org, "admin")

	person, _ := w.person("")
	reg := "ТЕ" + fmt.Sprintf("%08d", time.Now().UnixNano()%100000000)
	if _, err := w.plain.Exec(ctx,
		`INSERT INTO registry.user_eid_identities (user_id, person_etsi, given_name, surname, claims, reg_number)
		 VALUES ($1::uuid, $2, 'Тест', 'Хүн', '{}', $3)`, person, "PNOMN-"+suffix(), reg); err != nil {
		t.Fatal(err)
	}
	if code := w.do(admin, org, http.MethodPost, "/partners/", map[string]string{"handle": strings.ToLower(reg)}, nil); code != http.StatusCreated {
		t.Errorf("a person by their register: %d, want 201", code)
	}

	other, otherSlug := w.org()
	number := fmt.Sprintf("9%06d", time.Now().UnixNano()%1000000)
	if _, err := w.plain.Exec(ctx, `INSERT INTO workspace.tenant_profiles (tenant_id, registration_number) VALUES ($1::uuid, $2)
		 ON CONFLICT (tenant_id) DO UPDATE SET registration_number = EXCLUDED.registration_number`,
		other, number); err != nil {
		t.Fatal(err)
	}
	var out struct {
		Organisations []struct {
			Slug string `json:"slug"`
		} `json:"organisations"`
	}
	if code := w.do(admin, org, http.MethodGet, "/partners/directory?q="+number, nil, &out); code != http.StatusOK {
		t.Fatalf("directory: %d", code)
	}
	if len(out.Organisations) != 1 || out.Organisations[0].Slug != otherSlug {
		t.Errorf("directory by register %s: %+v, want %s", number, out.Organisations, otherSlug)
	}
}

// Open details (an ID card's, an organisation's public address) are seen by being partners: no share, never
// before the partnership is active, and nothing secret (a bank account) among them.
func TestPartnersSeeEachOthersOpenDetails(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	org, slug := w.org()
	admin := w.staff(org, "admin")
	if _, err := w.plain.Exec(ctx,
		`INSERT INTO workspace.tenant_profiles (tenant_id, phone, email) VALUES ($1::uuid, '+97670000001', 'open@org.mn')
		 ON CONFLICT (tenant_id) DO UPDATE SET phone = EXCLUDED.phone, email = EXCLUDED.email`, org); err != nil {
		t.Fatal(err)
	}
	if _, err := w.plain.Exec(ctx,
		`INSERT INTO workspace.profile_values (tenant_id, code, value) VALUES ($1::uuid, 'org.bank.account', '5001234567')`, org); err != nil {
		t.Fatal(err)
	}
	citizen, home := w.person("")
	var req sent
	if code := w.do(citizen, home, http.MethodPost, "/partners/", map[string]string{"slug": slug}, &req); code != http.StatusCreated {
		t.Fatalf("request: %d", code)
	}
	type open struct {
		Values []struct{ Code, Value string } `json:"values"`
	}
	var before open
	w.do(citizen, home, http.MethodGet, "/partners/"+req.ID+"/open", nil, &before)
	if len(before.Values) != 0 {
		t.Fatalf("open details before the partnership is active: %+v", before.Values)
	}
	if code := w.do(admin, org, http.MethodPost, "/partners/"+req.ID+"/accept", nil, nil); code != http.StatusNoContent {
		t.Fatalf("accept: %d", code)
	}
	var got open
	if code := w.do(citizen, home, http.MethodGet, "/partners/"+req.ID+"/open", nil, &got); code != http.StatusOK {
		t.Fatalf("open: %d", code)
	}
	seen := map[string]string{}
	for _, v := range got.Values {
		seen[v.Code] = v.Value
	}
	if seen["org.phone"] != "+97670000001" || seen["org.email"] != "open@org.mn" {
		t.Errorf("the organisation's open details: %v, want its phone and email", seen)
	}
	if _, ok := seen["org.bank.account"]; ok {
		t.Errorf("a bank account came back as open")
	}
}
