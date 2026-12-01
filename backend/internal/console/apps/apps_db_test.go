package apps

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/audit"
	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// screen builds the apps screen over a catalogue the test hands in, wired to
// the real audit trail the way internal/console/service.go wires it.
func screen(t *testing.T, pool *pgxpool.Pool, entries []catalog.CatalogApp) (*Service, operator.Session) {
	t.Helper()
	op := operator.New(pool)
	auditScreen := audit.New(op, pool)
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	return New(op, Deps{
		DB: pool, Catalog: func(context.Context) ([]catalog.CatalogApp, error) { return entries, nil },
		Audit: func(ctx context.Context, id string) ([]operator.AuditEntry, error) {
			return auditScreen.ListAudit(ctx, "", "console_app", id)
		},
	}), optest.Session(account)
}

// forgetOps leaves Ops uninstalled for one test and puts its row back after.
func forgetOps(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	ctx := context.Background()
	var version string
	var enabled, had bool
	err := pool.QueryRow(ctx, `SELECT installed_version, enabled FROM operator.console_apps WHERE app_id = $1`, OpsID).
		Scan(&version, &enabled)
	had = err == nil
	if _, err := pool.Exec(ctx, `DELETE FROM operator.console_apps WHERE app_id = $1`, OpsID); err != nil {
		t.Fatalf("forget ops: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, `DELETE FROM operator.console_apps WHERE app_id = $1`, OpsID)
		if had {
			_, _ = pool.Exec(ctx, `INSERT INTO operator.console_apps (app_id, installed_version, enabled) VALUES ($1, $2, $3)`,
				OpsID, version, enabled)
		}
	})
}

func find(listed []Listed, id string) *Listed {
	for i := range listed {
		if listed[i].ID == id {
			return &listed[i]
		}
	}
	return nil
}

// The console's base is two apps, Platform and Settings: on the rail, listed
// installed and built in. Settings carries the App Store, whose one screen is
// exact so the installed apps' screens under /cp/apps/<slug> stay their own
// tiles'. Ops is offered but not installed.
func TestTheConsoleHasTwoBaseApps(t *testing.T) {
	pool := optest.Pool(t)
	service, sess := screen(t, pool, nil)
	forgetOps(t, pool)
	ctx := context.Background()

	tiles, err := service.Menus(ctx, sess, "mn")
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	if len(tiles) != 2 || tiles[0].ID != PlatformID || tiles[1].ID != SettingsID || tiles[0].Literal || tiles[1].Literal {
		t.Fatalf("the rail is %+v, want platform then settings, labelled by key", tiles)
	}
	hrefs := map[string]Item{}
	for _, tile := range tiles {
		for _, sec := range tile.Sections {
			for _, it := range sec.Items {
				hrefs[tile.ID+" "+it.Href] = it
			}
		}
	}
	for _, want := range []string{PlatformID + " /cp/profile", PlatformID + " /cp/tenants", SettingsID + " /cp/config", SettingsID + " /cp/apps"} {
		if _, ok := hrefs[want]; !ok {
			t.Fatalf("no %s on the rail: %+v", want, tiles)
		}
	}
	if !hrefs[SettingsID+" /cp/apps"].Exact {
		t.Fatal("the store's screen is not exact")
	}

	listed, err := service.List(ctx)
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	for _, id := range []string{PlatformID, SettingsID} {
		found := find(listed, id)
		if found == nil || found.Source != "core" || !found.Builtin || !found.Installed || !found.Enabled || found.InstalledVersion != config.PlatformVersion {
			t.Fatalf("%s's list row is not core/builtin/installed at %s: %+v", id, config.PlatformVersion, found)
		}
	}
	if ops := find(listed, OpsID); ops == nil || ops.Builtin || ops.Installed || !ops.Runnable {
		t.Fatalf("ops should be listed runnable and not installed: %+v", ops)
	}
}

// Ops is installed from the store at the platform's version, then it is on
// the rail; uninstalled, it is gone again.
func TestOpsIsInstalledFromTheStore(t *testing.T) {
	pool := optest.Pool(t)
	service, sess := screen(t, pool, nil)
	forgetOps(t, pool)
	ctx := context.Background()

	if err := service.Install(ctx, sess, OpsID, "watch the platform"); err != nil {
		t.Fatalf("install: %v", err)
	}
	tiles, err := service.Menus(ctx, sess, "mn")
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	if len(tiles) != 3 || tiles[1].ID != OpsID || tiles[1].Order != 30 {
		t.Fatalf("ops is not between platform and settings: %+v", tiles)
	}
	listed, err := service.List(ctx)
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if ops := find(listed, OpsID); ops == nil || !ops.Installed || !ops.Enabled || ops.InstalledVersion != config.PlatformVersion {
		t.Fatalf("ops is not installed at %s: %+v", config.PlatformVersion, ops)
	}

	if err := service.Uninstall(ctx, sess, OpsID, "not needed here"); err != nil {
		t.Fatalf("uninstall: %v", err)
	}
	tiles, err = service.Menus(ctx, sess, "mn")
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	if len(tiles) != 2 {
		t.Fatalf("ops is still on the rail after uninstall: %+v", tiles)
	}
}

// No operator can take a base app off the rail: uninstall, disable and
// upgrade all refuse it.
func TestABaseAppCannotBeChanged(t *testing.T) {
	pool := optest.Pool(t)
	service, sess := screen(t, pool, nil)
	ctx := context.Background()

	for _, id := range []string{PlatformID, SettingsID} {
		if err := service.Uninstall(ctx, sess, id, "try to remove a base app"); !errors.Is(err, ErrBuiltin) {
			t.Fatalf("uninstall %s: got %v, want ErrBuiltin", id, err)
		}
		if err := service.SetEnabled(ctx, sess, id, false, "try to disable a base app"); !errors.Is(err, ErrBuiltin) {
			t.Fatalf("disable %s: got %v, want ErrBuiltin", id, err)
		}
		if err := service.Upgrade(ctx, sess, id, "try to upgrade a base app"); !errors.Is(err, ErrBuiltin) {
			t.Fatalf("upgrade %s: got %v, want ErrBuiltin", id, err)
		}
	}
}

// A distribution changes a base app by registering its own under the same id:
// the rail shows the replacement, and its API is mounted behind the gate.
func TestADistributionReplacesABaseApp(t *testing.T) {
	pool := optest.Pool(t)
	service, sess := screen(t, pool, nil)
	forgetOps(t, pool)
	ctx := context.Background()

	core, _ := nexus.ConsoleBase(PlatformID)
	t.Cleanup(func() { nexus.RegisterConsoleBase(core) })
	tile := core.ConsoleTile()
	tile.Sections = []Section{{ID: "dist", Label: "dist", Items: []Item{{Href: "/cp/dist", Label: "dist", Icon: "package"}}}}
	nexus.RegisterConsoleBase(distApp{nexus.StaticConsoleApp{Tile: tile}})

	tiles, err := service.Menus(ctx, sess, "mn")
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	if tiles[0].ID != PlatformID || len(tiles[0].Sections) != 1 || tiles[0].Sections[0].Items[0].Href != "/cp/dist" {
		t.Fatalf("the platform tile was not replaced: %+v", tiles[0])
	}

	r := chi.NewRouter()
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			next.ServeHTTP(w, req.WithContext(operator.WithSession(req.Context(), sess)))
		})
	})
	service.MountModules(r)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/apps/"+PlatformID+"/ping", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("the replacement's API answered %d, want 200", rec.Code)
	}
}

// distApp is a distribution's replacement with an API of its own.
type distApp struct{ nexus.StaticConsoleApp }

func (distApp) RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler) {
	r.With(gate).Get("/ping", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
}

// fakeApp is a module with console screens, registered for one test. menus,
// when non-nil, overrides the default ConsoleMenus. unguarded skips wrapping
// its own route in the gate it is handed, as a module that forgot would.
type fakeApp struct {
	id, capability string
	menus          []nexus.MenuDefinition
	unguarded      bool
}

func (f fakeApp) ID() string                                                 { return f.id }
func (f fakeApp) Name() string                                               { return "Fake console app" }
func (f fakeApp) Version() string                                            { return "1.0.0" }
func (f fakeApp) Dependencies() []nexus.Dependency                           { return nil }
func (f fakeApp) Permissions() []nexus.PermissionDefinition                  { return nil }
func (f fakeApp) Menus() []nexus.MenuDefinition                              { return nil }
func (f fakeApp) RegisterRoutes(chi.Router, func(http.Handler) http.Handler) {}
func (f fakeApp) ConsoleCapability() string                                  { return f.capability }
func (f fakeApp) RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler) {
	route := r.With(gate)
	if f.unguarded {
		route = r
	}
	route.Get("/ping", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
	route.Post("/ping", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
}
func (f fakeApp) ConsoleMenus() []nexus.MenuDefinition {
	if f.menus != nil {
		return f.menus
	}
	return []nexus.MenuDefinition{
		{ID: "fake_home", Label: "Fake", Icon: "package", Order: 1},
		{ID: "fake_list", ParentID: "fake_home", Label: "Everything", Path: "/cp/apps/fake", Icon: "package"},
	}
}

func catalogWith(id string, surfaces ...string) []catalog.CatalogApp {
	return []catalog.CatalogApp{{
		ID: id, Slug: "fake", Name: "Fake console app", Version: "1.0.0",
		Manifest: catalog.Manifest{ID: id, Name: "Fake console app", Version: "1.0.0", Surfaces: surfaces},
	}}
}

func forgetApp(t *testing.T, pool *pgxpool.Pool, id string) {
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM operator.console_apps WHERE app_id = $1`, id)
	})
}

// Installing needs three things to agree: the catalogue offers it on the
// operator surface, the binary carries it, and it is not one of the console's
// own. Then it is in the rail, and disabling takes it out again.
func TestACatalogueAppIsInstalledIntoTheRail(t *testing.T) {
	pool := optest.Pool(t)
	id := "test.console.fake." + time.Now().Format("150405.000")
	nexus.Register(fakeApp{id: id})
	service, sess := screen(t, pool, catalogWith(id, catalog.SurfaceOperator))
	forgetApp(t, pool, id)
	ctx := context.Background()

	listed, err := service.List(ctx)
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	var seen bool
	for _, app := range listed {
		if app.ID == id {
			seen = true
			if !app.Runnable || app.Installed || app.Builtin {
				t.Fatalf("before install the app should be runnable, not installed, not built in: %+v", app)
			}
		}
	}
	if !seen {
		t.Fatal("the catalogue app was not listed")
	}

	if err := service.Install(ctx, sess, id, "prove the store installs"); err != nil {
		t.Fatalf("install: %v", err)
	}
	if optest.AuditCount(t, pool, sess.ID, "operator.app.install") != 1 {
		t.Fatal("installing left no audit row")
	}
	tiles, err := service.Menus(ctx, sess, "mn")
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	// Settings, which holds the store, is pinned to the bottom of the rail
	// (Order 1000); the newest app sits just above it.
	if tiles[len(tiles)-1].ID != SettingsID {
		t.Fatalf("settings is not the last tile: %+v", tiles[len(tiles)-1])
	}
	last := tiles[len(tiles)-2]
	if last.ID != id || !last.Literal || last.Icon != "package" || last.Sections[0].Items[0].Href != "/cp/apps/fake" {
		t.Fatalf("the installed app is not the tile above the store as expected: %+v", last)
	}

	if err := service.SetEnabled(ctx, sess, id, false, "prove disabling"); err != nil {
		t.Fatalf("disable: %v", err)
	}
	tiles, _ = service.Menus(ctx, sess, "mn")
	for _, tile := range tiles {
		if tile.ID == id {
			t.Fatal("a disabled app is still in the rail")
		}
	}
	if err := service.Uninstall(ctx, sess, id, "prove uninstalling"); err != nil {
		t.Fatalf("uninstall: %v", err)
	}
	if on, _ := service.enabled(ctx, id); on {
		t.Fatal("an uninstalled app still counts as enabled")
	}
}

func TestTheStoreRefusesWhatItCannotInstall(t *testing.T) {
	pool := optest.Pool(t)
	notCompiled := "test.console.absent." + time.Now().Format("150405.000")
	service, sess := screen(t, pool, catalogWith(notCompiled, catalog.SurfaceOperator))
	ctx := context.Background()

	if err := service.Install(ctx, sess, SettingsID, "why"); !errors.Is(err, ErrBuiltin) {
		t.Fatalf("installing the built-in settings answered %v, want ErrBuiltin", err)
	}
	if err := service.Install(ctx, sess, notCompiled, "why"); !errors.Is(err, ErrNotRunnable) {
		t.Fatalf("installing an app the binary lacks answered %v, want ErrNotRunnable", err)
	}
	if err := service.Install(ctx, sess, "test.console.nowhere", "why"); !errors.Is(err, ErrNotInCatalog) {
		t.Fatalf("installing an unknown app answered %v, want ErrNotInCatalog", err)
	}
}

// Upgrade shares Install's refusal: a catalogue entry the binary does not
// carry a nexus.ConsoleApp for cannot be moved to a new version either.
func TestUpgradeRefusesAnAppTheBinaryDoesNotCarry(t *testing.T) {
	pool := optest.Pool(t)
	notCompiled := "test.console.absent." + time.Now().Format("150405.000")
	service, sess := screen(t, pool, catalogWith(notCompiled, catalog.SurfaceOperator))
	ctx := context.Background()

	if err := service.Upgrade(ctx, sess, notCompiled, "why"); !errors.Is(err, ErrNotRunnable) {
		t.Fatalf("upgrading an app the binary lacks answered %v, want ErrNotRunnable", err)
	}
}

// Two orphan items — each naming a ParentID no group declares — must not
// each mint their own fallback section: Section.ID is a React list key, and
// two sections sharing app.ID would collide.
func TestOrphanMenuItemsShareOneFallbackSection(t *testing.T) {
	app := fakeApp{id: "test.console.orphan", menus: []nexus.MenuDefinition{
		{ID: "a", ParentID: "missing1", Label: "A", Path: "/cp/apps/fake/a"},
		{ID: "b", ParentID: "missing2", Label: "B", Path: "/cp/apps/fake/b"},
	}}
	catApp := catalog.CatalogApp{ID: app.id, Name: "Fake console app"}

	tile := tileOf(catApp, app, "mn")

	var fallback []Section
	for _, sec := range tile.Sections {
		if sec.ID == catApp.ID {
			fallback = append(fallback, sec)
		}
	}
	if len(fallback) != 1 {
		t.Fatalf("want exactly one fallback section, got %d: %+v", len(fallback), tile.Sections)
	}
	if len(fallback[0].Items) != 2 {
		t.Fatalf("want both orphan items in the one fallback section: %+v", fallback[0].Items)
	}
}

// The gate is what stands between an operator and an app's API: the app must
// be installed and on, and the operator's role must hold the app's capability.
func TestTheGateOpensOnlyForAnInstalledAppAndAnEntitledRole(t *testing.T) {
	pool := optest.Pool(t)
	id := "test.console.gated." + time.Now().Format("150405.000")
	nexus.Register(fakeApp{id: id, capability: string(operator.CapSettingsWrite)})
	service, superadmin := screen(t, pool, catalogWith(id, catalog.SurfaceOperator))
	forgetApp(t, pool, id)
	auditor, _ := optest.Account(t, pool, operator.RoleAuditor)

	ping := func(sess operator.Session) int {
		handler := service.Gate(id, string(operator.CapSettingsWrite))(
			http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) }))
		req := httptest.NewRequest(http.MethodGet, "/api/platform/v1/apps/"+id+"/ping", nil)
		req = req.WithContext(operator.WithSession(req.Context(), sess))
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec.Code
	}

	// No session on the context at all — the door every other console route
	// answers the same way.
	noSession := httptest.NewRequest(http.MethodGet, "/api/platform/v1/apps/"+id+"/ping", nil)
	rec := httptest.NewRecorder()
	service.Gate(id, string(operator.CapSettingsWrite))(
		http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })).
		ServeHTTP(rec, noSession)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("a request with no session answered %d, want 401", rec.Code)
	}

	if got := ping(superadmin); got != http.StatusForbidden {
		t.Fatalf("an uninstalled app answered %d, want 403", got)
	}
	if err := service.Install(context.Background(), superadmin, id, "open the gate"); err != nil {
		t.Fatalf("install: %v", err)
	}
	if got := ping(superadmin); got != http.StatusOK {
		t.Fatalf("an installed app answered %d for a superadmin, want 200", got)
	}
	if got := ping(optest.Session(auditor)); got != http.StatusForbidden {
		t.Fatalf("an auditor without settings.write got %d, want 403", got)
	}

	// Past the gate, the app is told who is asking and what their role may do (pkg/nexus/console_operator.go).
	var seen nexus.ConsoleOperator
	req := httptest.NewRequest(http.MethodGet, "/api/platform/v1/apps/"+id+"/ping", nil)
	req = req.WithContext(operator.WithSession(req.Context(), superadmin))
	service.Gate(id, string(operator.CapSettingsWrite))(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen, _ = nexus.ConsoleOperatorFrom(r.Context())
	})).ServeHTTP(httptest.NewRecorder(), req)
	if seen.ID != superadmin.ID || seen.Role != string(operator.RoleSuperadmin) || !seen.May(string(operator.CapSupport)) {
		t.Fatalf("the app was not handed the operator: %+v", seen)
	}

	// The rail agrees with the gate: an installed app's tile is offered to a
	// role that holds its capability and withheld from one that does not.
	ctx := context.Background()
	auditorTiles, err := service.Menus(ctx, optest.Session(auditor), "mn")
	if err != nil {
		t.Fatalf("menus for auditor: %v", err)
	}
	for _, tile := range auditorTiles {
		if tile.ID == id {
			t.Fatalf("an auditor without settings.write was offered %s's tile", id)
		}
	}
	superadminTiles, err := service.Menus(ctx, superadmin, "mn")
	if err != nil {
		t.Fatalf("menus for superadmin: %v", err)
	}
	var forSuperadmin bool
	for _, tile := range superadminTiles {
		if tile.ID == id {
			forSuperadmin = true
		}
	}
	if !forSuperadmin {
		t.Fatalf("a superadmin was not offered %s's tile", id)
	}
	if err := service.SetEnabled(context.Background(), superadmin, id, false, "close the gate"); err != nil {
		t.Fatalf("disable: %v", err)
	}
	if got := ping(superadmin); got != http.StatusForbidden {
		t.Fatalf("a disabled app answered %d, want 403", got)
	}
}

// An app that declares a group with no items in it, or no menus at all, has
// nowhere for an operator to go: it must not become a tile that locks the
// rail up when the frontend tries to draw its (empty) sections.
func TestAnAppWithNoMenuItemsGetsNoTile(t *testing.T) {
	pool := optest.Pool(t)
	stamp := time.Now().Format("150405.000")
	emptyGroup := "test.console.emptygroup." + stamp
	noMenus := "test.console.nomenus." + stamp

	nexus.Register(fakeApp{id: emptyGroup, menus: []nexus.MenuDefinition{
		{ID: "empty_home", Label: "Empty", Icon: "package"},
	}})
	nexus.Register(fakeApp{id: noMenus, menus: []nexus.MenuDefinition{}})

	entries := append(catalogWith(emptyGroup, catalog.SurfaceOperator), catalogWith(noMenus, catalog.SurfaceOperator)...)
	service, sess := screen(t, pool, entries)
	forgetApp(t, pool, emptyGroup)
	forgetApp(t, pool, noMenus)
	ctx := context.Background()

	if err := service.Install(ctx, sess, emptyGroup, "install an app with an empty group"); err != nil {
		t.Fatalf("install %s: %v", emptyGroup, err)
	}
	if err := service.Install(ctx, sess, noMenus, "install an app with no menus"); err != nil {
		t.Fatalf("install %s: %v", noMenus, err)
	}

	tiles, err := service.Menus(ctx, sess, "mn")
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	for _, tile := range tiles {
		if tile.ID == emptyGroup {
			t.Fatalf("an app whose only group has no items got a tile: %+v", tile)
		}
		if tile.ID == noMenus {
			t.Fatalf("an app with no menus at all got a tile: %+v", tile)
		}
	}
}

// The gate mounted in front of a module's API must hold even when the module
// forgets to wrap its own routes in it — MountModules applies the gate to the
// whole /apps/{id} mount, not only to what RegisterConsoleRoutes does with it.
func TestMountModulesGatesARouteEvenWhenTheModuleForgetsTo(t *testing.T) {
	pool := optest.Pool(t)
	id := "test.console.unguarded." + time.Now().Format("150405.000")
	nexus.Register(fakeApp{id: id, capability: string(operator.CapSettingsWrite), unguarded: true})
	service, superadmin := screen(t, pool, catalogWith(id, catalog.SurfaceOperator))
	forgetApp(t, pool, id)
	auditor, _ := optest.Account(t, pool, operator.RoleAuditor)
	ctx := context.Background()

	if err := service.Install(ctx, superadmin, id, "mount an app that forgets its own gate"); err != nil {
		t.Fatalf("install: %v", err)
	}

	r := chi.NewRouter()
	service.MountModules(r)

	req := httptest.NewRequest(http.MethodGet, "/apps/"+id+"/ping", nil)
	req = req.WithContext(operator.WithSession(req.Context(), optest.Session(auditor)))
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusForbidden {
		t.Fatalf("an auditor reached an unguarded route through the mount: got %d, want 403", rec.Code)
	}
}

// A console app cannot import the operator plane, so it has no way to record
// its own writes for RequireAudit. The gate records them instead: a write
// through a mounted app leaves an operator.app.write row, and a read leaves
// none.
func TestTheGateRecordsAnAuditRowForEveryWriteAnAppServes(t *testing.T) {
	pool := optest.Pool(t)
	id := "test.console.audited." + time.Now().Format("150405.000")
	nexus.Register(fakeApp{id: id})
	service, sess := screen(t, pool, catalogWith(id, catalog.SurfaceOperator))
	forgetApp(t, pool, id)
	ctx := context.Background()

	if err := service.Install(ctx, sess, id, "mount an app whose writes the gate must audit"); err != nil {
		t.Fatalf("install: %v", err)
	}

	r := chi.NewRouter()
	service.MountModules(r)

	get := httptest.NewRequest(http.MethodGet, "/apps/"+id+"/ping", nil)
	get = get.WithContext(operator.WithSession(get.Context(), sess))
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, get)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /ping answered %d, want 200", rec.Code)
	}
	if got := optest.AuditCount(t, pool, sess.ID, "operator.app.write"); got != 0 {
		t.Fatalf("a GET left %d operator.app.write rows, want 0", got)
	}

	post := httptest.NewRequest(http.MethodPost, "/apps/"+id+"/ping", nil)
	post.Header.Set("X-Reason", "prove the gate records the write")
	post = post.WithContext(operator.WithSession(post.Context(), sess))
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, post)
	if rec.Code != http.StatusOK {
		t.Fatalf("POST /ping answered %d, want 200", rec.Code)
	}
	if got := optest.AuditCount(t, pool, sess.ID, "operator.app.write"); got != 1 {
		t.Fatalf("a POST left %d operator.app.write rows, want 1", got)
	}
}

// A console app's own pages sit behind the same gate as its API, mounted at
// its slug, even when the module does not wrap them itself.
func TestMountPagesGatesAConsoleAppsPages(t *testing.T) {
	pool := optest.Pool(t)
	id := "test.console.pages" + time.Now().Format("150405000")
	nexus.Register(pagesApp{fakeApp{id: id, capability: string(operator.CapSettingsWrite)}})
	service, superadmin := screen(t, pool, catalogWith(id, catalog.SurfaceOperator))
	forgetApp(t, pool, id)
	auditor, _ := optest.Account(t, pool, operator.RoleAuditor)
	if err := service.Install(context.Background(), superadmin, id, "mount an app with pages"); err != nil {
		t.Fatalf("install: %v", err)
	}
	r := chi.NewRouter()
	service.MountPages(r)
	open := func(sess operator.Session) int {
		req := httptest.NewRequest(http.MethodGet, "/"+nexus.AppSlug(id)+"/", nil)
		req = req.WithContext(operator.WithSession(req.Context(), sess))
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		return rec.Code
	}
	if got := open(superadmin); got != http.StatusOK {
		t.Fatalf("a superadmin got %d from the app's page, want 200", got)
	}
	if got := open(optest.Session(auditor)); got != http.StatusForbidden {
		t.Fatalf("an auditor without settings.write got %d from the app's page, want 403", got)
	}
}

type pagesApp struct{ fakeApp }

func (pagesApp) RegisterConsolePages(r chi.Router, _ func(http.Handler) http.Handler) {
	r.Get("/", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
}
