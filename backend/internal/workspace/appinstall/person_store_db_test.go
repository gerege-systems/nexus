package appinstall_test

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/appinstall"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// The personal store's isolation is row-level security, not the WHERE clause
// alone (see person_store.go's package comment): migration 00112's
// person_isolation policy is what a wrong userID argument, or a connection
// bound to the wrong person, actually runs into. So this test builds a real
// guarded pool — the same construction ssoprovider's cross-tenant test uses —
// rather than the plain pool the rest of this package's DB tests share, which
// carries no binding at all and would let every one of these assertions pass
// on the WHERE clause even if the policy were dropped tomorrow.
//
//	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/appinstall/...
func guardedPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	dsn := testutil.DSN(t)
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
		testutil.Skip(t, "the test database carries no row-level security policies")
	}
	return pool
}

// personCtx is the context dbguard binds a person's own connection from: no
// tenant, the person-path marker, and the claims it reads app.current_user
// from — exactly what the session middleware builds for somebody signed in to
// no organisation (see auth.Middleware and pkg/nexus/service.go).
func personCtx(userID string) context.Context {
	ctx := nexus.WithUser(context.Background(), nexus.UserClaims{UserID: userID})
	return nexus.WithPersonScope(ctx)
}

func TestPersonStore(t *testing.T) {
	pool := guardedPool(t)
	audit.UseDatabase(pool)
	t.Cleanup(func() { audit.UseDatabase(nil) })

	stamp := time.Now().UnixNano()
	personApp := catalog.CatalogApp{
		ID: fmt.Sprintf("mn.test.person.%d", stamp), Slug: fmt.Sprintf("person-app-%d", stamp),
		Name: "Person App", Version: "1.0.0", Visibility: "public",
		Manifest: catalog.Manifest{
			ID: fmt.Sprintf("mn.test.person.%d", stamp), Name: "Person App", Version: "1.0.0",
			Type: catalog.TypeExternal, Surfaces: []string{catalog.SurfacePerson},
			External: &catalog.ExternalSpec{LaunchURL: "https://person-app.test/launch"},
		},
	}
	orgOnlyApp := catalog.CatalogApp{
		ID: fmt.Sprintf("mn.test.orgonly.%d", stamp), Slug: fmt.Sprintf("org-only-%d", stamp),
		Name: "Org Only App", Version: "1.0.0", Visibility: "public",
		Manifest: catalog.Manifest{
			ID: fmt.Sprintf("mn.test.orgonly.%d", stamp), Name: "Org Only App", Version: "1.0.0",
			Type: catalog.TypeExternal, Surfaces: []string{catalog.SurfaceWorkspace},
			External: &catalog.ExternalSpec{LaunchURL: "https://org-only.test/launch"},
		},
	}
	ai := appinstall.NewAppInstaller(pool, []catalog.CatalogApp{personApp, orgOnlyApp}, "1.0.0")
	// An external app is in the store only once an operator added it (00171).
	if err := ai.SyncCatalog(context.Background()); err != nil {
		t.Fatalf("sync: %v", err)
	}
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO registry.local_apps (app_id, kind) VALUES ($1, 'organisation')`, personApp.ID); err != nil {
		t.Fatalf("add to the local store: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.apps WHERE id = ANY($1)`,
			[]string{personApp.ID, orgOnlyApp.ID})
	})

	// Two real accounts: person_isolation compares user_id to an existing
	// registry.users row is not required by the policy itself, but a real id
	// is what the rest of the platform's rows would carry, and this runs
	// unguarded (context.Background binds role NONE — the login role) exactly
	// like every other fixture insert in this package.
	var personA, personB string
	for _, into := range []*string{&personA, &personB} {
		if err := pool.QueryRow(context.Background(),
			`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Person')
			 RETURNING id::text`, fmt.Sprintf("person-store-%d-%p@isolation.test", stamp, into)).Scan(into); err != nil {
			t.Fatalf("create a person: %v", err)
		}
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(),
			`DELETE FROM registry.users WHERE id = ANY($1::uuid[])`, []string{personA, personB})
	})

	ctxA, ctxB := personCtx(personA), personCtx(personB)

	// Installing an app with no person surface is refused before anything is
	// written.
	if err := ai.InstallForPerson(ctxA, personA, orgOnlyApp.Slug, ""); !errors.Is(err, appinstall.ErrNotPersonApp) {
		t.Fatalf("installing a workspace-only app: got %v, want ErrNotPersonApp", err)
	}

	if err := ai.InstallForPerson(ctxA, personA, personApp.Slug, "just because"); err != nil {
		t.Fatalf("install: %v", err)
	}

	// The authorization endpoint asks from an unbound context; the lookup has
	// to bind itself to the person or RLS answers "not installed".
	h := appinstall.New(appinstall.Deps{DB: pool, Installer: ai})
	if ok, err := h.PersonAppInstalled(context.Background(), personA, personApp.ID); err != nil || !ok {
		t.Errorf("PersonAppInstalled(A) = %v, %v; want true", ok, err)
	}
	if ok, err := h.PersonAppInstalled(context.Background(), personB, personApp.ID); err != nil || ok {
		t.Errorf("PersonAppInstalled(B) = %v, %v; want false", ok, err)
	}

	listed, err := ai.ListForPerson(ctxA, personA, false)
	if err != nil {
		t.Fatalf("list for A: %v", err)
	}
	found := false
	for _, app := range listed {
		if app.ID == personApp.ID {
			found = true
			if !app.Installed || !app.Enabled {
				t.Errorf("person A's row: installed=%v enabled=%v, want both true", app.Installed, app.Enabled)
			}
			if app.InstalledVersion != "1.0.0" {
				t.Errorf("installed_version = %q, want 1.0.0", app.InstalledVersion)
			}
		}
	}
	if !found {
		t.Fatal("person A installed the app but does not see it listed as installed")
	}

	// Row-level security, not the WHERE clause: bound as B, but asking with
	// A's own id — a policy that had been dropped would still answer this
	// correctly, because the argument matches the row. Only person_isolation
	// stops it.
	crossRead, err := ai.ListForPerson(ctxB, personA, false)
	if err != nil {
		t.Fatalf("list for B asking about A: %v", err)
	}
	for _, app := range crossRead {
		if app.ID == personApp.ID && app.Installed {
			t.Error("person B's connection can read person A's installation row")
		}
	}
	// And B's own ordinary list — asking with their own id — sees nothing
	// installed, which is the same fact from the shape every other screen
	// uses it in.
	listedB, err := ai.ListForPerson(ctxB, personB, false)
	if err != nil {
		t.Fatalf("list for B: %v", err)
	}
	for _, app := range listedB {
		if app.ID == personApp.ID && app.Installed {
			t.Error("person B appears to have installed person A's app")
		}
	}

	// The audit row, written under the caller's own binding.
	var auditCount int
	if err := pool.QueryRow(context.Background(),
		`SELECT count(*) FROM workspace.audit_events
		  WHERE tenant_id IS NULL AND user_id = $1 AND action = 'person.app.install' AND resource = $2`,
		personA, personApp.ID).Scan(&auditCount); err != nil {
		t.Fatalf("read the audit trail: %v", err)
	}
	if auditCount != 1 {
		t.Errorf("person.app.install audit rows = %d, want 1", auditCount)
	}

	// Disable, then uninstall: a round trip back to "not installed".
	if err := ai.SetEnabledForPerson(ctxA, personA, personApp.Slug, false, ""); err != nil {
		t.Fatalf("disable: %v", err)
	}
	listed, err = ai.ListForPerson(ctxA, personA, false)
	if err != nil {
		t.Fatalf("list after disable: %v", err)
	}
	for _, app := range listed {
		if app.ID == personApp.ID {
			if !app.Installed {
				t.Error("disabling uninstalled the app")
			}
			if app.Enabled {
				t.Error("the app is still enabled after being disabled")
			}
		}
	}

	if err := ai.UninstallForPerson(ctxA, personA, personApp.Slug, ""); err != nil {
		t.Fatalf("uninstall: %v", err)
	}
	listed, err = ai.ListForPerson(ctxA, personA, false)
	if err != nil {
		t.Fatalf("list after uninstall: %v", err)
	}
	for _, app := range listed {
		if app.ID == personApp.ID && app.Installed {
			t.Error("the app is still installed after being uninstalled")
		}
	}

	// Uninstalling again refuses: there is nothing left to remove.
	if err := ai.UninstallForPerson(ctxA, personA, personApp.Slug, ""); !errors.Is(err, appinstall.ErrNotInstalled) {
		t.Errorf("uninstalling twice: got %v, want ErrNotInstalled", err)
	}
}

// A distribution's default person app is installed for every person on their
// first read, and a removal lasts: the row stays, switched off.
func TestDefaultPersonApps(t *testing.T) {
	pool := guardedPool(t)
	stamp := time.Now().UnixNano()
	app := catalog.CatalogApp{
		ID: fmt.Sprintf("mn.test.persondefault.%d", stamp), Slug: fmt.Sprintf("person-default-%d", stamp),
		Name: "Default Person App", Version: "1.0.0", Visibility: "public",
		Manifest: catalog.Manifest{
			ID: fmt.Sprintf("mn.test.persondefault.%d", stamp), Name: "Default Person App", Version: "1.0.0",
			Type: catalog.TypeExternal, Surfaces: []string{catalog.SurfacePerson},
			External: &catalog.ExternalSpec{LaunchURL: "https://person-default.test/launch"},
		},
	}
	previous := appinstall.DefaultPersonApps
	appinstall.DefaultPersonApps = []string{app.ID}
	t.Cleanup(func() { appinstall.DefaultPersonApps = previous })
	ai := appinstall.NewAppInstaller(pool, []catalog.CatalogApp{app}, "1.0.0")

	var person string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Person') RETURNING id::text`,
		fmt.Sprintf("person-default-%d@isolation.test", stamp)).Scan(&person); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, person) })
	ctx := personCtx(person)

	enabled := func() bool {
		ids, err := ai.GetEnabledAppIDsForPerson(ctx, person)
		if err != nil {
			t.Fatal(err)
		}
		return slices.Contains(ids, app.ID)
	}
	if !enabled() {
		t.Fatal("the distribution's default person app is not installed on first read")
	}
	if err := ai.UninstallForPerson(ctx, person, app.Slug, ""); err != nil {
		t.Fatal(err)
	}
	if enabled() {
		t.Fatal("a removed default came back on the next read")
	}
}
