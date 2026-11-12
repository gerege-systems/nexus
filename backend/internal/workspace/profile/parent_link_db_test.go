/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The link between a parent organisation and its child organisations, asked as
 * the roles production asks it as.
 *
 * Every assertion here is about one organisation's session being told
 * something about another organisation, or changing another's row. From the
 * superuser TEST_DATABASE_URL signs in as, none of it is a question: row-level
 * security does not apply and each test would pass with the checks deleted. So
 * the code under test runs on linkFixture.app, a pool that is what the
 * platform's own pool is:
 *
 *   - every connection's session user is gerege_nexus_api (dbguard.LoginRole),
 *     unprivileged, as DATABASE_URL is since migration 00115;
 *   - dbguard binds each acquisition from the request's context, so a handler
 *     runs as gerege_nexus_tenant under tenant_isolation with its own
 *     organisation bound, and the SDK's lookup, which steps onto the platform
 *     path, runs as gerege_nexus_api under platform_path.
 *
 * linkFixture.owner is the superuser, and only writes fixtures: each row under
 * the organisation that owns it in production — a child's claim on the child's
 * own profile, a membership in the organisation it is a membership of.
 */

package profile

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type linkFixture struct {
	owner  *pgxpool.Pool // the superuser: fixtures and read-backs only
	app    *pgxpool.Pool // gerege_nexus_api behind dbguard: everything under test
	suffix string
}

// caller is a session: the organisation it is acting in and the person.
// admin is what the session's claims say, which is what requireAdmin reads;
// whether the person holds the admin role in the database is a separate fact,
// set by member(), and the functions ask for that one.
type caller struct {
	tenantID, userID string
	admin            bool
	impersonated     bool
}

func (c caller) ctx() context.Context {
	ctx := nexus.WithWorkspaceID(context.Background(), c.tenantID)
	return auth.WithUserContext(ctx, auth.UserClaims{
		UserID: c.userID, WorkspaceID: c.tenantID, IsAdmin: c.admin, Impersonated: c.impersonated,
	})
}

func newLinkFixture(t *testing.T) *linkFixture {
	t.Helper()
	ctx := context.Background()
	f := &linkFixture{owner: testutil.DB(t), suffix: strings.ReplaceAll(uuid.NewString(), "-", "")[:12]}

	var apiRole bool
	if err := f.owner.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = $1)`, dbguard.LoginRole).Scan(&apiRole); err != nil {
		t.Fatalf("look for the API role: %v", err)
	}
	if !apiRole {
		testutil.Skip(t, dbguard.LoginRole+" does not exist (run the migrations)")
	}

	cfg, err := pgxpool.ParseConfig(testutil.DSN(t))
	if err != nil {
		t.Fatal(err)
	}
	// The session becomes the API's login role, so that dbguard's "role none"
	// is that role and not the superuser the connection authenticated as.
	cfg.AfterConnect = func(ctx context.Context, conn *pgx.Conn) error {
		_, err := conn.Exec(ctx, `SET SESSION AUTHORIZATION `+dbguard.LoginRole)
		return err
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	f.app, err = pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(f.app.Close)
	probeCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := guard.Probe(probeCtx, f.app); err != nil {
		t.Fatal(err)
	}
	if !guard.Enabled() {
		testutil.Skip(t, "the test database carries no row-level security policies")
	}

	// Said by the database rather than assumed: which role each path runs as.
	var current, session string
	var privileged bool
	if err := f.app.QueryRow(nexus.WithoutWorkspace(ctx),
		`SELECT current_user::text, session_user::text,
		        (SELECT r.rolsuper OR r.rolbypassrls FROM pg_roles r WHERE r.rolname = current_user)`).
		Scan(&current, &session, &privileged); err != nil {
		t.Fatal(err)
	}
	if current != dbguard.LoginRole || session != dbguard.LoginRole || privileged {
		t.Fatalf("the platform path runs as %s (session %s, privileged %v); want %s, unprivileged",
			current, session, privileged, dbguard.LoginRole)
	}
	if err := f.app.QueryRow(nexus.WithWorkspaceID(ctx, uuid.NewString()),
		`SELECT current_user::text`).Scan(&current); err != nil {
		t.Fatal(err)
	}
	if current != dbguard.TenantRole {
		t.Fatalf("a request in an organisation runs as %s; want %s", current, dbguard.TenantRole)
	}
	return f
}

// org is an organisation of its own, named label and then the run's suffix.
func (f *linkFixture) org(t *testing.T, label string) (id, name string) {
	t.Helper()
	name = "Group " + f.suffix + " " + label
	if err := f.owner.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $2) RETURNING id::text`,
		"grp-"+f.suffix+"-"+strings.ToLower(label), name).Scan(&id); err != nil {
		t.Fatalf("organisation %s: %v", label, err)
	}
	t.Cleanup(func() { _, _ = f.owner.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, id) })
	return id, name
}

func (f *linkFixture) person(t *testing.T, label string) string {
	t.Helper()
	var id string
	if err := f.owner.QueryRow(context.Background(),
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', $2) RETURNING id::text`,
		"grp-"+f.suffix+"-"+label+"@example.mn", "Group "+label).Scan(&id); err != nil {
		t.Fatalf("person %s: %v", label, err)
	}
	t.Cleanup(func() { _, _ = f.owner.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, id) })
	return id
}

// member puts the person in the organisation, in the organisation's own rows.
func (f *linkFixture) member(t *testing.T, tenantID, userID string, admin, active bool) {
	t.Helper()
	ctx := context.Background()
	if _, err := f.owner.Exec(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id, active) VALUES ($1::uuid, $2::uuid, $3)`,
		tenantID, userID, active); err != nil {
		t.Fatalf("membership: %v", err)
	}
	if admin {
		grantAdmin(t, f.owner, tenantID, userID)
	}
}

// grantAdmin gives a member the organisation's admin role, which is what
// workspace.administers_organisation and auth.HoldsAdminSQL both read.
func grantAdmin(t *testing.T, pool *pgxpool.Pool, tenantID, userID string) {
	t.Helper()
	tag, err := pool.Exec(context.Background(),
		`INSERT INTO workspace.membership_roles (membership_id, role_id)
		 SELECT m.id, r.id
		   FROM workspace.memberships m
		   JOIN workspace.roles r ON r.tenant_id = m.tenant_id AND r.code = 'admin'
		  WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid`, tenantID, userID)
	if err != nil {
		t.Fatalf("admin role: %v", err)
	}
	if tag.RowsAffected() != 1 {
		t.Fatalf("admin role: %d rows granted, want 1", tag.RowsAffected())
	}
}

// claimed is a link as every link was before migration 00208: the child's own
// profile names the parent, and nobody at the parent has confirmed it.
func (f *linkFixture) claimed(t *testing.T, childID, parentID string) {
	t.Helper()
	if _, err := f.owner.Exec(context.Background(),
		`UPDATE workspace.tenant_profiles SET parent_tenant_id = $2::uuid WHERE tenant_id = $1::uuid`,
		childID, parentID); err != nil {
		t.Fatalf("claim: %v", err)
	}
}

// confirmed is claimed and then confirmed by the parent's administrator,
// through the function that does it in production and as production calls
// it: on f.app, from the parent's session (gerege_nexus_tenant, the parent as
// app.current_tenant, its administrator as app.current_user), so the
// function's session binding and administrator check both apply.
func (f *linkFixture) confirmed(t *testing.T, childID, parentID, parentAdminID string) {
	t.Helper()
	f.claimed(t, childID, parentID)
	var done bool
	if err := f.app.QueryRow(caller{tenantID: parentID, userID: parentAdminID}.ctx(),
		`SELECT workspace.confirm_parent_link($1::uuid, $2::uuid, $3::uuid)`,
		childID, parentID, parentAdminID).Scan(&done); err != nil || !done {
		t.Fatalf("confirm: done=%v err=%v", done, err)
	}
}

// link reads a child's row back as the owner: the parent it names, and whether
// that is confirmed.
func (f *linkFixture) link(t *testing.T, childID string) (parentID string, confirmed bool) {
	t.Helper()
	if err := f.owner.QueryRow(context.Background(),
		`SELECT COALESCE(parent_tenant_id::text, ''), parent_confirmed_at IS NOT NULL
		   FROM workspace.tenant_profiles WHERE tenant_id = $1::uuid`, childID).Scan(&parentID, &confirmed); err != nil {
		t.Fatalf("read the link: %v", err)
	}
	return parentID, confirmed
}

// do sends one request as the caller through the profile's own route table.
func (f *linkFixture) do(t *testing.T, as caller, method, target, body string) *httptest.ResponseRecorder {
	t.Helper()
	pass := func(next http.Handler) http.Handler { return next }
	// What auth.Handlers.RequireAdmin does: the session's claim, no database.
	requireAdmin := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if claims, err := auth.UserFromContext(r.Context()); err != nil || !claims.IsAdmin {
				httpx.Error(w, http.StatusForbidden, "forbidden: tenant administrator role required")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
	router := chi.NewRouter()
	router.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// The caller's own context, carrying chi's routing state over: the
			// handlers read {id} from it.
			ctx := context.WithValue(as.ctx(), chi.RouteCtxKey, chi.RouteContext(r.Context()))
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	})
	New(f.app, auth.NewSessionStore(f.app, 0), nil).Routes(router, pass, pass, requireAdmin)

	req := httptest.NewRequest(method, target, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

func (f *linkFixture) children(t *testing.T, as caller) []ChildLink {
	t.Helper()
	res := f.do(t, as, http.MethodGet, "/tenant/children", "")
	if res.Code != http.StatusOK {
		t.Fatalf("the list answered %d: %s", res.Code, res.Body.String())
	}
	var body struct {
		Children []ChildLink `json:"children"`
	}
	if err := json.Unmarshal(res.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	return body.Children
}

func (f *linkFixture) audited(t *testing.T, tenantID, action, userID string) int {
	t.Helper()
	var n int
	if err := f.owner.QueryRow(context.Background(),
		`SELECT count(*) FROM workspace.audit_events WHERE tenant_id = $1::uuid AND action = $2 AND user_id = $3`,
		tenantID, action, userID).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

// told counts the rows on the other side's trail: written by nobody this
// organisation has (user_id NULL), naming the organisation that acted.
func (f *linkFixture) told(t *testing.T, tenantID, action, key, about string) int {
	t.Helper()
	var n int
	if err := f.owner.QueryRow(context.Background(),
		`SELECT count(*) FROM workspace.audit_events
		  WHERE tenant_id = $1::uuid AND action = $2 AND user_id IS NULL AND details->>$3 = $4`,
		tenantID, action, key, about).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func (f *linkFixture) recordAudit(t *testing.T) {
	t.Helper()
	audit.UseDatabase(f.app)
	t.Cleanup(func() { audit.UseDatabase(nil) })
}

// ------------------------------------------------------------------ the SDK

// Children is the confirmed, live, direct children — and what the platform
// path adds is visible in the same test: bound to the parent, the rows that
// answer the question are not there to be read.
func TestChildrenListsOnlyConfirmedLiveDirectChildren(t *testing.T) {
	f := newLinkFixture(t)
	ctx := context.Background()
	group := AsOrganisationGroup(f.app)

	parent, _ := f.org(t, "Parent")
	admin, staff := f.person(t, "admin"), f.person(t, "staff")
	f.member(t, parent, admin, true, true)
	f.member(t, parent, staff, false, true)

	second, secondName := f.org(t, "B")
	first, firstName := f.org(t, "A")
	pending, _ := f.org(t, "Pending")
	suspended, _ := f.org(t, "Suspended")
	deleting, _ := f.org(t, "Deleting")
	grandchild, _ := f.org(t, "Grandchild")
	f.confirmed(t, second, parent, admin)
	f.confirmed(t, first, parent, admin)
	f.claimed(t, pending, parent) // as every link is on the day of the migration
	f.confirmed(t, suspended, parent, admin)
	f.confirmed(t, deleting, parent, admin)
	secondAdmin := f.person(t, "second-admin")
	f.member(t, second, secondAdmin, true, true)
	f.confirmed(t, grandchild, second, secondAdmin)
	for _, set := range []struct{ id, column string }{
		{suspended, "suspended_at"}, {deleting, "deletion_scheduled_at"},
	} {
		if _, err := f.owner.Exec(ctx, `UPDATE registry.tenants SET `+set.column+` = now() WHERE id = $1::uuid`, set.id); err != nil {
			t.Fatal(err)
		}
	}
	// A door shut to citizens is not a state of the organisation, and the rest
	// of its profile is not the parent's to be handed.
	if _, err := f.owner.Exec(ctx, `UPDATE registry.tenants SET join_policy = 'closed' WHERE id = $1::uuid`, first); err != nil {
		t.Fatal(err)
	}
	if _, err := f.owner.Exec(ctx,
		`UPDATE workspace.tenant_profiles SET legal_name = 'Нууц ХХК', registration_number = '7654321'
		  WHERE tenant_id = $1::uuid`, first); err != nil {
		t.Fatal(err)
	}

	want := []nexus.GroupOrganisation{
		{ID: first, Name: firstName, Kind: "organisation"},
		{ID: second, Name: secondName, Kind: "organisation"},
	}
	for _, as := range []caller{{tenantID: parent, userID: admin, admin: true}, {tenantID: parent, userID: staff}} {
		got, err := group.Children(as.ctx(), parent)
		if err != nil {
			t.Fatalf("Children: %v", err)
		}
		if !slices.Equal(got, want) {
			t.Fatalf("Children = %+v, want %+v", got, want)
		}
		if out, _ := json.Marshal(got); strings.Contains(string(out), "7654321") || strings.Contains(string(out), "Нууц") {
			t.Fatalf("Children carries a child's profile: %s", out)
		}
	}
	if n := reflect.TypeOf(nexus.GroupOrganisation{}).NumField(); n != 3 {
		t.Errorf("GroupOrganisation has %d fields; it is an id, a name and a kind", n)
	}

	// The control: the same session, bound as an app's own query would be
	// (gerege_nexus_tenant, tenant_isolation), reads none of the rows above.
	var visible int
	if err := f.app.QueryRow(caller{tenantID: parent, userID: admin}.ctx(),
		`SELECT count(*) FROM workspace.tenant_profiles WHERE parent_tenant_id = $1::uuid`, parent).Scan(&visible); err != nil {
		t.Fatal(err)
	}
	if visible != 0 {
		t.Fatalf("a session of the parent reads %d child profiles under tenant_isolation; the test is not running as %s",
			visible, dbguard.TenantRole)
	}

	// Direct children only: the grandchild is its own parent's, and nobody
	// else's. And an organisation with none gets an empty list, not a refusal.
	got, err := group.Children(caller{tenantID: second, userID: secondAdmin}.ctx(), second)
	if err != nil || len(got) != 1 || got[0].ID != grandchild {
		t.Fatalf("the child's own children = %+v, %v; want the grandchild alone", got, err)
	}
	lone, _ := f.org(t, "Lone")
	f.member(t, lone, staff, false, true)
	if got, err := group.Children(caller{tenantID: lone, userID: staff}.ctx(), lone); err != nil || len(got) != 0 {
		t.Fatalf("an organisation with no children = %+v, %v; want an empty list", got, err)
	}
}

// Nobody lists the children of an organisation they are not acting in as an
// active member — and the answer is a refusal, never an empty list, which
// would read as "it has none".
func TestChildrenRefusesAnyoneNotActingInTheParentAsAnActiveMember(t *testing.T) {
	f := newLinkFixture(t)
	group := AsOrganisationGroup(f.app)

	parent, _ := f.org(t, "Parent")
	child, _ := f.org(t, "Child")
	sibling, _ := f.org(t, "Sibling")
	other, _ := f.org(t, "Other")
	admin := f.person(t, "admin")
	// The child's administrator is a member of the parent, as whoever recorded
	// the claim had to be: belonging to both still does not make the child's
	// session the parent's.
	childAdmin := f.person(t, "child-admin")
	stranger, gone := f.person(t, "stranger"), f.person(t, "gone")
	f.member(t, parent, admin, true, true)
	f.member(t, parent, childAdmin, false, true)
	f.member(t, parent, gone, true, false)
	f.member(t, child, childAdmin, true, true)
	f.member(t, other, stranger, true, true)
	f.confirmed(t, child, parent, admin)
	f.confirmed(t, sibling, parent, admin)

	noCaller := nexus.WithWorkspaceID(context.Background(), parent)
	for _, refusal := range []struct {
		name string
		ctx  context.Context
		of   string
	}{
		{"another organisation's children", caller{tenantID: other, userID: stranger, admin: true}.ctx(), parent},
		{"the parent's children, from a child", caller{tenantID: child, userID: childAdmin, admin: true}.ctx(), parent},
		{"a sibling's children", caller{tenantID: child, userID: childAdmin, admin: true}.ctx(), sibling},
		{"a session in the parent of somebody who is not a member", caller{tenantID: parent, userID: stranger}.ctx(), parent},
		{"a deactivated member", caller{tenantID: parent, userID: gone, admin: true}.ctx(), parent},
		{"nobody signed in", noCaller, parent},
		{"something that is not an organisation", caller{tenantID: "nowhere", userID: admin}.ctx(), "nowhere"},
	} {
		got, err := group.Children(refusal.ctx, refusal.of)
		if !errors.Is(err, nexus.ErrForbidden) || got != nil {
			t.Errorf("%s: Children = %+v, %v; want ErrForbidden and no list", refusal.name, got, err)
		}
	}
	if _, err := group.Children(context.Background(), parent); !errors.Is(err, nexus.ErrWorkspaceMissing) {
		t.Errorf("no organisation in the context: err = %v, want ErrWorkspaceMissing", err)
	}
}

// Parent is the organisation that confirmed this one, its id and name; a claim
// is not a parent, and nothing else about the group is told.
func TestParentIsTheConfirmedParentAndNothingElse(t *testing.T) {
	f := newLinkFixture(t)
	ctx := context.Background()
	group := AsOrganisationGroup(f.app)

	top, _ := f.org(t, "Top")
	parent, parentName := f.org(t, "Parent")
	child, _ := f.org(t, "Child")
	sibling, _ := f.org(t, "Sibling")
	topAdmin, admin, staff := f.person(t, "top-admin"), f.person(t, "admin"), f.person(t, "staff")
	f.member(t, top, topAdmin, true, true)
	f.member(t, parent, admin, true, true)
	f.member(t, child, staff, false, true)
	f.confirmed(t, parent, top, topAdmin)
	f.confirmed(t, sibling, parent, admin)
	inChild := caller{tenantID: child, userID: staff}.ctx()

	// No claim, then a claim nobody has confirmed: the state every existing
	// link is in after the migration.
	if got, ok, err := group.Parent(inChild, child); err != nil || ok || got != (nexus.GroupOrganisation{}) {
		t.Fatalf("no parent: Parent = %+v, %v, %v", got, ok, err)
	}
	f.claimed(t, child, parent)
	if got, ok, err := group.Parent(inChild, child); err != nil || ok || got != (nexus.GroupOrganisation{}) {
		t.Fatalf("an unconfirmed claim: Parent = %+v, %v, %v; want none", got, ok, err)
	}

	f.confirmed(t, child, parent, admin)
	got, ok, err := group.Parent(inChild, child)
	if err != nil || !ok || got != (nexus.GroupOrganisation{ID: parent, Name: parentName}) {
		t.Fatalf("Parent = %+v, %v, %v; want the parent's id and name alone", got, ok, err)
	}

	// Only of the organisation the session is acting in.
	for name, of := range map[string]string{"its parent's parent": parent, "its sibling's parent": sibling, "the top's": top} {
		if got, ok, err := group.Parent(inChild, of); !errors.Is(err, nexus.ErrForbidden) || ok || got != (nexus.GroupOrganisation{}) {
			t.Errorf("a child asking for %s: Parent = %+v, %v, %v; want ErrForbidden", name, got, ok, err)
		}
	}
	if _, _, err := group.Parent(context.Background(), child); !errors.Is(err, nexus.ErrWorkspaceMissing) {
		t.Errorf("no organisation in the context: err = %v, want ErrWorkspaceMissing", err)
	}

	// A parent nobody can act in is no parent, and which it is stays there.
	if _, err := f.owner.Exec(ctx, `UPDATE registry.tenants SET suspended_at = now() WHERE id = $1::uuid`, parent); err != nil {
		t.Fatal(err)
	}
	if got, ok, err := group.Parent(inChild, child); err != nil || ok || got != (nexus.GroupOrganisation{}) {
		t.Fatalf("a suspended parent: Parent = %+v, %v, %v; want none", got, ok, err)
	}
}

// ------------------------------------------------------- the parent's answer

func TestAParentsAdministratorConfirmsDeclinesAndRemoves(t *testing.T) {
	f := newLinkFixture(t)
	f.recordAudit(t)

	parent, parentName := f.org(t, "Parent")
	kept, keptName := f.org(t, "Kept")
	refused, _ := f.org(t, "Refused")
	admin, keptAdmin := f.person(t, "admin"), f.person(t, "kept-admin")
	f.member(t, parent, admin, true, true)
	f.member(t, kept, keptAdmin, true, true)
	f.claimed(t, kept, parent)
	f.claimed(t, refused, parent)
	asParent := caller{tenantID: parent, userID: admin, admin: true}
	asKept := caller{tenantID: kept, userID: keptAdmin, admin: true}

	// Both claims wait, and the child sees its own as waiting.
	waiting := f.children(t, asParent)
	if len(waiting) != 2 || waiting[0].Confirmed || waiting[1].Confirmed {
		t.Fatalf("before any answer: %+v; want two unconfirmed claims", waiting)
	}
	var own TenantProfile
	if err := json.Unmarshal(f.do(t, asKept, http.MethodGet, "/tenant/profile", "").Body.Bytes(), &own); err != nil {
		t.Fatal(err)
	}
	if own.ParentTenantID != parent || own.ParentName != parentName || own.ParentConfirmed {
		t.Fatalf("the child's own claim: %+v; want the parent named and unconfirmed", own)
	}

	if res := f.do(t, asParent, http.MethodPost, "/tenant/children/"+kept+"/confirm", ""); res.Code != http.StatusNoContent {
		t.Fatalf("confirming answered %d: %s", res.Code, res.Body.String())
	}
	if named, confirmed := f.link(t, kept); named != parent || !confirmed {
		t.Fatalf("after confirming: parent %q confirmed %v", named, confirmed)
	}
	var by string
	if err := f.owner.QueryRow(context.Background(),
		`SELECT COALESCE(parent_confirmed_by::text, '') FROM workspace.tenant_profiles WHERE tenant_id = $1::uuid`,
		kept).Scan(&by); err != nil || by != admin {
		t.Fatalf("confirmed by %q (%v), want the parent's administrator", by, err)
	}
	if err := json.Unmarshal(f.do(t, asKept, http.MethodGet, "/tenant/profile", "").Body.Bytes(), &own); err != nil {
		t.Fatal(err)
	}
	if !own.ParentConfirmed {
		t.Fatal("the child does not see its link as confirmed")
	}
	// Confirming twice is one act.
	if res := f.do(t, asParent, http.MethodPost, "/tenant/children/"+kept+"/confirm", ""); res.Code != http.StatusNoContent {
		t.Fatalf("confirming again answered %d", res.Code)
	}
	if n := f.audited(t, parent, "tenant.child_confirmed", admin); n != 1 {
		t.Errorf("%d tenant.child_confirmed rows on the parent's trail, want 1", n)
	}
	// And the child's trail is told, once, by whom: the parent organisation.
	if n := f.told(t, kept, "tenant.parent_confirmed", "parent_tenant_id", parent); n != 1 {
		t.Errorf("%d tenant.parent_confirmed rows on the child's trail, want 1", n)
	}

	if res := f.do(t, asParent, http.MethodDelete, "/tenant/children/"+refused, ""); res.Code != http.StatusNoContent {
		t.Fatalf("declining answered %d: %s", res.Code, res.Body.String())
	}
	if named, _ := f.link(t, refused); named != "" {
		t.Fatalf("a declined claim still names %q", named)
	}
	if n := f.audited(t, parent, "tenant.child_declined", admin); n != 1 {
		t.Errorf("%d tenant.child_declined rows, want 1", n)
	}
	if n := f.told(t, refused, "tenant.parent_declined", "parent_tenant_id", parent); n != 1 {
		t.Errorf("%d tenant.parent_declined rows on the child's trail, want 1", n)
	}

	after := f.children(t, asParent)
	if len(after) != 1 || after[0] != (ChildLink{ID: kept, Name: keptName, Confirmed: true}) {
		t.Fatalf("after the two answers: %+v; want the confirmed child alone", after)
	}

	if res := f.do(t, asParent, http.MethodDelete, "/tenant/children/"+kept, ""); res.Code != http.StatusNoContent {
		t.Fatalf("removing answered %d: %s", res.Code, res.Body.String())
	}
	if named, confirmed := f.link(t, kept); named != "" || confirmed {
		t.Fatalf("after removing: parent %q confirmed %v", named, confirmed)
	}
	if n := f.audited(t, parent, "tenant.child_removed", admin); n != 1 {
		t.Errorf("%d tenant.child_removed rows, want 1", n)
	}
	if n := f.told(t, kept, "tenant.parent_removed", "parent_tenant_id", parent); n != 1 {
		t.Errorf("%d tenant.parent_removed rows on the child's trail, want 1", n)
	}
	if left := f.children(t, asParent); len(left) != 0 {
		t.Fatalf("after removing: %+v; want no children", left)
	}
}

// The authority rule, from every side it could be got round: an organisation's
// administrator acts on its own direct children's links and on nobody else's.
func TestOnlyTheDirectParentsAdministratorActsOnALink(t *testing.T) {
	f := newLinkFixture(t)

	top, _ := f.org(t, "Top")
	parent, _ := f.org(t, "Parent")
	child, _ := f.org(t, "Child")
	sibling, _ := f.org(t, "Sibling")
	other, _ := f.org(t, "Other")
	topAdmin, admin, childAdmin := f.person(t, "top-admin"), f.person(t, "admin"), f.person(t, "child-admin")
	staff, gone, stranger := f.person(t, "staff"), f.person(t, "gone"), f.person(t, "stranger")
	f.member(t, top, topAdmin, true, true)
	f.member(t, parent, admin, true, true)
	f.member(t, parent, staff, false, true)
	f.member(t, parent, gone, true, false)
	f.member(t, parent, childAdmin, false, true)
	f.member(t, child, childAdmin, true, true)
	f.member(t, other, stranger, true, true)
	f.confirmed(t, parent, top, topAdmin)
	f.confirmed(t, child, parent, admin)
	f.claimed(t, sibling, parent)

	// admin: true throughout, so every request passes requireAdmin and it is
	// the function that has to refuse.
	asTop := caller{tenantID: top, userID: topAdmin, admin: true}
	asChild := caller{tenantID: child, userID: childAdmin, admin: true}
	for _, refusal := range []struct {
		name   string
		as     caller
		target string
	}{
		{"a member of the parent who is not its administrator", caller{tenantID: parent, userID: staff, admin: true}, sibling},
		{"a deactivated administrator of the parent", caller{tenantID: parent, userID: gone, admin: true}, sibling},
		{"an administrator of an unrelated organisation", caller{tenantID: other, userID: stranger, admin: true}, sibling},
		{"somebody with no membership, in the parent's session", caller{tenantID: parent, userID: stranger, admin: true}, sibling},
		{"the child, on its own claim", asChild, child},
		{"the child, on its sibling's claim", asChild, sibling},
		{"the child, on its parent", asChild, parent},
		{"the parent's parent, on a grandchild", asTop, child},
		{"the parent's parent, on a grandchild's sibling", asTop, sibling},
	} {
		for _, act := range []struct{ method, path string }{
			{http.MethodPost, "/tenant/children/" + refusal.target + "/confirm"},
			{http.MethodDelete, "/tenant/children/" + refusal.target},
		} {
			if res := f.do(t, refusal.as, act.method, act.path, ""); res.Code != http.StatusForbidden {
				t.Errorf("%s: %s answered %d, want 403: %s", refusal.name, act.method, res.Code, res.Body.String())
			}
		}
	}
	// A list is refused, not emptied, to whoever does not administer the organisation.
	for name, as := range map[string]caller{
		"a member who is not an administrator": {tenantID: parent, userID: staff, admin: true},
		"somebody with no membership":          {tenantID: parent, userID: stranger, admin: true},
	} {
		if res := f.do(t, as, http.MethodGet, "/tenant/children", ""); res.Code != http.StatusForbidden {
			t.Errorf("%s: the list answered %d, want 403: %s", name, res.Code, res.Body.String())
		}
	}
	if res := f.do(t, asChild, http.MethodPost, "/tenant/children/not-an-id/confirm", ""); res.Code != http.StatusBadRequest {
		t.Errorf("a malformed id answered %d, want 400", res.Code)
	}

	// Nothing moved.
	for _, expected := range []struct {
		of, parent string
		confirmed  bool
	}{{parent, top, true}, {child, parent, true}, {sibling, parent, false}} {
		if named, confirmed := f.link(t, expected.of); named != expected.parent || confirmed != expected.confirmed {
			t.Errorf("a refused act changed a link: parent %q confirmed %v, want %q %v",
				named, confirmed, expected.parent, expected.confirmed)
		}
	}

	// And the same rule below the handlers, as the role a child's own code
	// runs as: the row is the child's to write under tenant_isolation, the
	// link on it is not — neither the confirmation nor the claim, which goes
	// through workspace.claim_parent_link and its checks or not at all.
	inSibling := caller{tenantID: sibling, userID: stranger}.ctx()
	for _, direct := range []struct {
		name, sql string
		args      []any
	}{
		{"confirming its own claim",
			`UPDATE workspace.tenant_profiles SET parent_confirmed_at = now() WHERE tenant_id = $1::uuid`, []any{sibling}},
		{"naming who confirmed it",
			`UPDATE workspace.tenant_profiles SET parent_confirmed_by = $2::uuid WHERE tenant_id = $1::uuid`, []any{sibling, admin}},
		{"naming a parent it does not belong to",
			`UPDATE workspace.tenant_profiles SET parent_tenant_id = $2::uuid WHERE tenant_id = $1::uuid`, []any{sibling, other}},
		{"clearing its claim",
			`UPDATE workspace.tenant_profiles SET parent_tenant_id = NULL WHERE tenant_id = $1::uuid`, []any{sibling}},
	} {
		_, err := f.app.Exec(inSibling, direct.sql, direct.args...)
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || pgErr.Code != sqlstateInsufficientPrivilege ||
			!strings.Contains(pgErr.Message, "through workspace.claim_parent_link") {
			t.Errorf("an organisation's own session %s directly: %v, want the trigger's refusal (42501)", direct.name, err)
		}
	}
	if named, confirmed := f.link(t, sibling); named != parent || confirmed {
		t.Errorf("a direct write moved the link: parent %q confirmed %v, want %q unconfirmed", named, confirmed, parent)
	}
}

// Each link function, called straight rather than through a handler, as the
// role a handler runs as and with the GUCs dbguard sets — bound to somebody
// other than the organisation and person its arguments name. Every argument
// list here is one the function would accept from the right session (the
// person named administers the organisation named), so a refusal is the
// session binding's and nothing else's; the positive calls at the end are the
// same arguments from the session they belong to.
func TestTheLinkFunctionsBelieveTheSessionNotTheirArguments(t *testing.T) {
	f := newLinkFixture(t)
	ctx := context.Background()

	parent, _ := f.org(t, "Parent")
	child, _ := f.org(t, "Child")
	admin, childAdmin := f.person(t, "admin"), f.person(t, "child-admin")
	f.member(t, parent, admin, true, true)
	f.member(t, child, childAdmin, true, true)
	f.member(t, parent, childAdmin, false, true)
	f.claimed(t, child, parent)

	tx, err := f.owner.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE `+dbguard.TenantRole); err != nil {
		t.Fatalf("become the tenant role: %v", err)
	}
	// What dbguard's bindStatement sets, transaction-local.
	bind := func(tenantID, userID string) {
		t.Helper()
		allowed := ""
		if tenantID != "" {
			allowed = "{" + tenantID + "}"
		}
		if _, err := tx.Exec(ctx,
			`SELECT set_config('app.current_tenant', $1, true), set_config('app.allowed_tenants', $2, true),
			        set_config('app.current_user', $3, true)`, tenantID, allowed, userID); err != nil {
			t.Fatalf("bind: %v", err)
		}
	}
	refused := func(sql string, args ...any) bool {
		t.Helper()
		nested, err := tx.Begin(ctx)
		if err != nil {
			t.Fatalf("savepoint: %v", err)
		}
		defer func() { _ = nested.Rollback(ctx) }()
		_, err = nested.Exec(ctx, sql, args...)
		if err == nil {
			return false
		}
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == sqlstateInsufficientPrivilege && strings.Contains(pgErr.Message, "a session") {
			return true
		}
		t.Fatalf("%s\nrefused for another reason than the session: %v", sql, err)
		return false
	}

	const (
		claim   = `SELECT changed FROM workspace.claim_parent_link($1::uuid, $2::uuid, $3::uuid)`
		confirm = `SELECT workspace.confirm_parent_link($1::uuid, $2::uuid, $3::uuid)`
		remove  = `SELECT workspace.remove_child_link($1::uuid, $2::uuid, $3::uuid)`
		list    = `SELECT count(*) FROM workspace.child_links($1::uuid, $2::uuid)`
	)
	other := map[string]string{parent: child, child: parent, admin: childAdmin, childAdmin: admin}
	for _, call := range []struct {
		name             string
		sql              string
		args             []any
		tenantID, userID string // the session the call belongs to
	}{
		{"claim_parent_link", claim, []any{child, nil, childAdmin}, child, childAdmin},
		{"confirm_parent_link", confirm, []any{child, parent, admin}, parent, admin},
		{"remove_child_link", remove, []any{child, parent, admin}, parent, admin},
		{"child_links", list, []any{parent, admin}, parent, admin},
	} {
		for _, session := range []struct{ name, tenantID, userID string }{
			{"another organisation's session, the same person", other[call.tenantID], call.userID},
			{"the organisation's session, another person", call.tenantID, other[call.userID]},
			{"the other side's session and person", other[call.tenantID], other[call.userID]},
			{"a person's session, in no organisation", "", call.userID},
		} {
			bind(session.tenantID, session.userID)
			if !refused(call.sql, call.args...) {
				t.Errorf("%s from %s was not refused", call.name, session.name)
			}
		}
	}

	// The same arguments from their own sessions.
	bind(parent, admin)
	var listed int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM workspace.child_links($1::uuid, $2::uuid) WHERE child_id = $3::uuid`,
		parent, admin, child).Scan(&listed); err != nil || listed != 1 {
		t.Fatalf("child_links from the parent's session: %d rows, %v; want the child", listed, err)
	}
	var done bool
	if err := tx.QueryRow(ctx, confirm, child, parent, admin).Scan(&done); err != nil || !done {
		t.Fatalf("confirm_parent_link from the parent's session: %v, %v", done, err)
	}
	var wasConfirmed bool
	if err := tx.QueryRow(ctx, remove, child, parent, admin).Scan(&wasConfirmed); err != nil || !wasConfirmed {
		t.Fatalf("remove_child_link from the parent's session: %v, %v", wasConfirmed, err)
	}
	bind(child, childAdmin)
	var changed bool
	var previous *string
	if err := tx.QueryRow(ctx,
		`SELECT changed, previous_parent::text FROM workspace.claim_parent_link($1::uuid, $2::uuid, $3::uuid)`,
		child, parent, childAdmin).Scan(&changed, &previous); err != nil || !changed || previous != nil {
		t.Fatalf("claim_parent_link from the child's session: changed %v previous %v, %v", changed, previous, err)
	}
	var named string
	if err := tx.QueryRow(ctx,
		`SELECT COALESCE(parent_tenant_id::text, '') FROM workspace.tenant_profiles WHERE tenant_id = $1::uuid`,
		child).Scan(&named); err != nil || named != parent {
		t.Fatalf("after the child's claim it names %q (%v), want the parent", named, err)
	}
}

// ---------------------------------------------------------- the child's claim

// A confirmation is of one parent. Naming another, or none, makes it a claim
// again — whoever writes the column, the foreign key included.
func TestChangingTheParentClearsTheConfirmation(t *testing.T) {
	f := newLinkFixture(t)
	f.recordAudit(t)

	parent, _ := f.org(t, "Parent")
	elsewhere, _ := f.org(t, "Elsewhere")
	child, _ := f.org(t, "Child")
	admin, childAdmin := f.person(t, "admin"), f.person(t, "child-admin")
	f.member(t, parent, admin, true, true)
	f.member(t, child, childAdmin, true, true)
	f.member(t, parent, childAdmin, false, true)
	f.member(t, elsewhere, childAdmin, false, true)
	f.confirmed(t, child, parent, admin)
	asChild := caller{tenantID: child, userID: childAdmin, admin: true}
	put := func(body string) *httptest.ResponseRecorder {
		return f.do(t, asChild, http.MethodPut, "/tenant/profile", body)
	}

	// An unrelated edit, and the same parent sent again, leave it confirmed.
	for _, body := range []string{`{"phone":"+976 11 123456"}`, `{"parent_tenant_id":"` + parent + `"}`} {
		if res := put(body); res.Code != http.StatusOK {
			t.Fatalf("%s answered %d: %s", body, res.Code, res.Body.String())
		}
		if named, confirmed := f.link(t, child); named != parent || !confirmed {
			t.Fatalf("after %s: parent %q confirmed %v; want it still confirmed", body, named, confirmed)
		}
	}
	if n := f.audited(t, child, "tenant.parent_claimed", childAdmin); n != 0 {
		t.Errorf("%d tenant.parent_claimed rows for a claim that did not change", n)
	}

	res := put(`{"parent_tenant_id":"` + elsewhere + `"}`)
	var own TenantProfile
	if err := json.Unmarshal(res.Body.Bytes(), &own); res.Code != http.StatusOK || err != nil {
		t.Fatalf("naming another parent answered %d (%v): %s", res.Code, err, res.Body.String())
	}
	if own.ParentTenantID != elsewhere || own.ParentConfirmed {
		t.Fatalf("after naming another parent: %+v; want it named and unconfirmed", own)
	}
	if n := f.audited(t, child, "tenant.parent_claimed", childAdmin); n != 1 {
		t.Errorf("%d tenant.parent_claimed rows on the child's trail, want 1", n)
	}
	// Both parents' trails are told: the one now named, and the one left.
	if n := f.told(t, elsewhere, "tenant.child_claimed", "child_tenant_id", child); n != 1 {
		t.Errorf("%d tenant.child_claimed rows on the new parent's trail, want 1", n)
	}
	if n := f.told(t, parent, "tenant.child_withdrawn", "child_tenant_id", child); n != 1 {
		t.Errorf("%d tenant.child_withdrawn rows on the old parent's trail, want 1", n)
	}

	// Going back does not bring the old confirmation back.
	if res := put(`{"parent_tenant_id":"` + parent + `"}`); res.Code != http.StatusOK {
		t.Fatalf("naming the first parent again answered %d", res.Code)
	}
	if named, confirmed := f.link(t, child); named != parent || confirmed {
		t.Fatalf("back on the first parent: parent %q confirmed %v; want a claim", named, confirmed)
	}

	// Withdrawing is the child's own, confirmed or not.
	f.confirmed(t, child, parent, admin)
	if res := put(`{"parent_tenant_id":""}`); res.Code != http.StatusOK {
		t.Fatalf("withdrawing answered %d: %s", res.Code, res.Body.String())
	}
	if named, confirmed := f.link(t, child); named != "" || confirmed {
		t.Fatalf("after withdrawing: parent %q confirmed %v", named, confirmed)
	}
	if n := f.audited(t, child, "tenant.parent_withdrawn", childAdmin); n != 1 {
		t.Errorf("%d tenant.parent_withdrawn rows, want 1", n)
	}
	// The parent was left twice: for elsewhere, and now for nothing.
	if n := f.told(t, parent, "tenant.child_withdrawn", "child_tenant_id", child); n != 2 {
		t.Errorf("%d tenant.child_withdrawn rows on the parent's trail, want 2", n)
	}

	// An operator acting as the administrator does not speak to another organisation for it.
	impersonated := asChild
	impersonated.impersonated = true
	if res := f.do(t, impersonated, http.MethodPut, "/tenant/profile", `{"parent_tenant_id":"`+parent+`"}`); res.Code != http.StatusForbidden {
		t.Errorf("an impersonated claim answered %d, want 403", res.Code)
	}

	// The writer nobody wrote: the parent is deleted and the foreign key
	// clears the column. The confirmation goes with it.
	doomed, _ := f.org(t, "Doomed")
	doomedAdmin := f.person(t, "doomed-admin")
	f.member(t, doomed, doomedAdmin, true, true)
	f.confirmed(t, child, doomed, doomedAdmin)
	if _, err := f.owner.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, doomed); err != nil {
		t.Fatal(err)
	}
	if named, confirmed := f.link(t, child); named != "" || confirmed {
		t.Fatalf("after the parent was deleted: parent %q confirmed %v", named, confirmed)
	}
}

// An organisation is not its own parent, and no claim closes a loop — two
// organisations or three.
func TestAClaimCannotNameItselfOrCloseALoop(t *testing.T) {
	f := newLinkFixture(t)

	a, _ := f.org(t, "A")
	b, _ := f.org(t, "B")
	c, _ := f.org(t, "C")
	person := f.person(t, "admin")
	for _, tenant := range []string{a, b, c} {
		f.member(t, tenant, person, true, true)
	}
	claim := func(of, parent string) *httptest.ResponseRecorder {
		return f.do(t, caller{tenantID: of, userID: person, admin: true}, http.MethodPut, "/tenant/profile",
			`{"parent_tenant_id":"`+parent+`"}`)
	}

	if res := claim(a, a); res.Code != http.StatusBadRequest {
		t.Errorf("itself answered %d, want 400: %s", res.Code, res.Body.String())
	}
	if res := claim(a, b); res.Code != http.StatusOK {
		t.Fatalf("A under B answered %d: %s", res.Code, res.Body.String())
	}
	// Two: A is under B, so B under A would close it.
	if res := claim(b, a); res.Code != http.StatusConflict {
		t.Errorf("a loop of two answered %d, want 409: %s", res.Code, res.Body.String())
	}
	if res := claim(b, c); res.Code != http.StatusOK {
		t.Fatalf("B under C answered %d: %s", res.Code, res.Body.String())
	}
	// Three: A under B under C, so C under A would close it.
	if res := claim(c, a); res.Code != http.StatusConflict {
		t.Errorf("a loop of three answered %d, want 409: %s", res.Code, res.Body.String())
	}
	// C under B is a loop of two again, reached from the other side.
	if res := claim(c, b); res.Code != http.StatusConflict {
		t.Errorf("a loop through the middle answered %d, want 409: %s", res.Code, res.Body.String())
	}
	for _, expected := range []struct{ of, parent string }{{a, b}, {b, c}, {c, ""}} {
		if named, _ := f.link(t, expected.of); named != expected.parent {
			t.Errorf("a refused claim was written: parent %q, want %q", named, expected.parent)
		}
	}

	// An organisation the caller does not belong to, and one that does not
	// exist, are the same refusal.
	distant, _ := f.org(t, "Distant")
	for _, parent := range []string{distant, uuid.NewString(), "not-an-id"} {
		if res := claim(c, parent); res.Code != http.StatusBadRequest || !strings.Contains(res.Body.String(), errParentStranger) {
			t.Errorf("claiming %s answered %d %s; want 400 and the one refusal", parent, res.Code, res.Body.String())
		}
	}
	// And the claim is the organisation's administrator's: the session says
	// administrator, the database says member, and the function believes the database.
	staff := f.person(t, "staff")
	f.member(t, c, staff, false, true)
	f.member(t, distant, staff, false, true)
	if res := f.do(t, caller{tenantID: c, userID: staff, admin: true}, http.MethodPut, "/tenant/profile",
		`{"parent_tenant_id":"`+distant+`"}`); res.Code != http.StatusForbidden {
		t.Errorf("a member who is not an administrator claimed a parent: %d %s", res.Code, res.Body.String())
	}
}
