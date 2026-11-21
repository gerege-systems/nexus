package menu_test

import (
	"context"
	"net/http"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/pkg/catalog"

	"github.com/gerege-systems/nexus/backend/internal/workspace/coreapps"
	"github.com/gerege-systems/nexus/backend/internal/workspace/menu"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
)

// A module used to have to appear in blueprints.go before any of its menus were
// shown — including the ones it declares itself. That is a silent failure: the
// app installs, its screens work, and nothing in the sidebar points at them.
// This is the module that has no blueprint, standing in for the next one.
type blueprintlessModule struct{}

func (blueprintlessModule) ID() string                       { return "io.gerege.nexus.noblueprint" }
func (blueprintlessModule) Name() string                     { return "No Blueprint" }
func (blueprintlessModule) Version() string                  { return "1.0.0" }
func (blueprintlessModule) Dependencies() []nexus.Dependency { return nil }
func (blueprintlessModule) Permissions() []nexus.PermissionDefinition {
	return nil
}
func (blueprintlessModule) Menus() []nexus.MenuDefinition {
	// Declared out of order on purpose: what comes back must follow Order, not
	// the order they were written in.
	return []nexus.MenuDefinition{
		{ID: "noblueprint_third", Label: "Third", Path: "/noblueprint/c", Icon: "box", Order: 7},
		{ID: "noblueprint_home", Label: "Home", Path: "/noblueprint", Icon: "box", Order: 5},
		{ID: "noblueprint_second", Label: "Second", Path: "/noblueprint/b", Icon: "box", Order: 6},
	}
}
func (blueprintlessModule) RegisterRoutes(chi.Router, func(http.Handler) http.Handler) {}

type enabledStore struct {
	ids         []string
	personIDs   []string
	catalogApps []catalog.CatalogApp
}

func (s enabledStore) GetEnabledAppIDsForTenant(context.Context, string) ([]string, error) {
	return s.ids, nil
}
func (s enabledStore) GetEnabledAppIDsForPerson(context.Context, string) ([]string, error) {
	return s.personIDs, nil
}
func (s enabledStore) GetCatalog() []catalog.CatalogApp { return s.catalogApps }

func TestAModuleWithoutABlueprintStillContributesItsOwnScreens(t *testing.T) {
	mod := blueprintlessModule{}
	nexus.Register(mod)

	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{ids: []string{mod.ID()}}, "tenant", "user-1", "en", false)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}

	var found *nexus.MenuDefinition
	for i := range menus {
		if menus[i].ID == "noblueprint_home" {
			found = &menus[i]
		}
	}
	if found == nil {
		t.Fatalf("the module's own screen is missing from the sidebar: %+v", menus)
	}
	// It names no group, so it hangs under one named after the app, with the
	// slug taken from the app id.
	if found.ParentID != "noblueprint_menu" {
		t.Fatalf("expected the entry under the app's own group, got parent %q", found.ParentID)
	}
	if found.AppName != mod.Name() {
		t.Fatalf("expected the entry to name its app, got %q", found.AppName)
	}
}

// A module says what order its screens read in, and that used to be thrown
// away: every entry was rewritten to the same order and then sorted with an
// unstable sort, so core's three screens came out as organisation, people,
// departments — or any other arrangement, changing between builds.
func TestAModulesMenusKeepTheOrderItDeclared(t *testing.T) {
	mod := blueprintlessModule{}
	nexus.Register(mod)

	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{ids: []string{mod.ID()}}, "tenant", "user-1", "en", false)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}

	var got []string
	for _, item := range menus {
		if item.AppID == mod.ID() && item.ParentID != "" {
			got = append(got, item.ID)
		}
	}
	want := []string{"noblueprint_home", "noblueprint_second", "noblueprint_third"}
	if len(got) != len(want) {
		t.Fatalf("expected %d entries, got %v", len(want), got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("the module's order was not kept:\n got %v\nwant %v", got, want)
		}
	}
}

// checkBuiltInRows asserts menus is exactly want, in order — shared by the
// organisation- and home-caller built-in tests below.
func checkBuiltInRows(t *testing.T, menus []nexus.MenuDefinition, want []builtInRow) {
	t.Helper()
	if len(menus) != len(want) {
		t.Fatalf("expected exactly the %d built-in entries, got %+v", len(want), menus)
	}
	for i, w := range want {
		got := menus[i]
		if got.AppID != w.app || got.ID != w.id || got.ParentID != w.parent || got.Path != w.path || got.Label != w.label || got.Icon != w.icon {
			t.Fatalf("entry %d: got %+v, want %+v", i, got, w)
		}
	}
}

type builtInRow struct{ app, id, parent, path, label, icon string }

// With nothing installed, an organisation caller's menu is the built-in
// Platform: «Байгууллага» (its work: the dashboard, messages, services) and
// «Удирдлага» (the record, the members, access, the connectors, the plan, and the
// App Store last) — HandleMenus hides each from those without it. The
// organisation's rows are under its id (/org/<id>/…; "tenant" here).
func TestAnOrganisationCallerWithNothingInstalledGetsPlatformAndSettings(t *testing.T) {
	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{}, "tenant", "user-1", "mn", false)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	checkBuiltInRows(t, menus, []builtInRow{
		// Groups before their items: the order GetTenantMenus sorts into.
		{coreapps.PlatformID, "platform_modules", "", "", "Байгууллага", "boxes"},
		{coreapps.PlatformID, menu.SettingsGroupID, "", "", "Удирдлага", "settings"},
		{coreapps.PlatformID, "platform_dashboard", "platform_modules", "/org/tenant/dashboard", "Самбар", "layout-dashboard"},
		{coreapps.PlatformID, menu.MessagesItemID, "platform_modules", "/org/tenant/messages", "Харилцагчид", "message-circle"},
		{coreapps.PlatformID, menu.ServicesItemID, "platform_modules", "/org/tenant/services", "Үйлчилгээ", "layout-grid"},
		{coreapps.PlatformID, menu.ProfileItemID, menu.SettingsGroupID, "/org/tenant/settings/general", "Байгууллагын мэдээлэл", "landmark"},
		{coreapps.PlatformID, menu.MembersItemID, menu.SettingsGroupID, "/org/tenant/settings/members", "Ажилтан", "users"},
		{coreapps.PlatformID, menu.JoinItemID, menu.SettingsGroupID, "/org/tenant/settings/join", "Элсэх QR ба маягт", "qr-code"},
		{coreapps.PlatformID, menu.ServicesSettingsItemID, menu.SettingsGroupID, "/org/tenant/settings/services", "Үйлчилгээний хүртээл", "layout-grid"},
		{coreapps.PlatformID, menu.AccessItemID, menu.SettingsGroupID, "/org/tenant/settings/access", "Дүр ба эрх", "users"},
		{coreapps.PlatformID, menu.ConnectionsItemID, menu.SettingsGroupID, "/org/tenant/settings/integrations", "Холболт", "link"},
		{coreapps.PlatformID, menu.StorageItemID, menu.SettingsGroupID, "/org/tenant/settings/storage", "Файлын сан", "hard-drive"},
		{coreapps.PlatformID, menu.PlanItemID, menu.SettingsGroupID, "/org/tenant/settings/plan", "Багц ба хязгаар", "gauge"},
		{coreapps.PlatformID, menu.APIItemID, menu.SettingsGroupID, "/org/tenant/settings/api", "API ба Webhook", "code"},
		{coreapps.PlatformID, menu.StoreItemID, menu.SettingsGroupID, "/apps", "Апп Дэлгүүр", "store"},
	})
	if menus[0].AppName != "Самбар" || menus[0].AppIcon != "layout-dashboard" {
		t.Fatalf("the platform tile should be Самбар/layout-dashboard, got %+v", menus[0])
	}
}

// A home caller gets the same one app, holding the person's own screens and,
// in a «Тохиргоо» group, their settings and their own App Store: no
// organisation access control.
func TestAHomeCallerWithNothingInstalledGetsPlatformAndSettings(t *testing.T) {
	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{}, "", "user-1", "mn", true)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	checkBuiltInRows(t, menus, []builtInRow{
		{coreapps.PlatformID, "platform_modules", "", "", "Хувь хүн", "boxes"},
		{coreapps.PlatformID, menu.SettingsGroupID, "", "", "Миний тохиргоо", "settings"},
		{coreapps.PlatformID, "platform_dashboard", "platform_modules", "/account/dashboard", "Самбар", "layout-dashboard"},
		{coreapps.PlatformID, menu.MessagesItemID, "platform_modules", "/account/messages", "Харилцагчид", "message-circle"},
		{coreapps.PlatformID, menu.ServicesItemID, "platform_modules", "/account/services", "Үйлчилгээ", "layout-grid"},
		{coreapps.PlatformID, "platform_profile", menu.SettingsGroupID, "/account/profile", "Миний мэдээлэл", "user-round"},
		{coreapps.PlatformID, "platform_verify", menu.SettingsGroupID, "/account/settings/verify", "Баталгаажуулалт", "badge-check"},
		{coreapps.PlatformID, "platform_appearance", menu.SettingsGroupID, "/account/settings/appearance", "Харагдах байдал", "contrast"},
		{coreapps.PlatformID, "platform_organisations", menu.SettingsGroupID, "/account/settings/organisations", "Харьяалагдах байгууллага", "building-2"},
		{coreapps.PlatformID, "platform_security", menu.SettingsGroupID, "/account/settings/security", "Аюулгүй байдал", "lock"},
		{coreapps.PlatformID, "platform_integrations", menu.SettingsGroupID, "/account/settings/integrations", "Холболт", "link"},
		{coreapps.PlatformID, "platform_storage", menu.SettingsGroupID, "/account/settings/storage", "Файлын сан", "hard-drive"},
		{coreapps.PlatformID, "platform_install", menu.SettingsGroupID, "/account/settings/install", "Апп болгож суулгах", "monitor-down"},
	})
	if menus[0].AppName != "Самбар" || menus[0].AppIcon != "layout-dashboard" {
		t.Fatalf("the platform tile should be Самбар/layout-dashboard, got %+v", menus[0])
	}
}

// personSurfaceModule is a compiled module offered on the person surface, with
// no MenuPermission — visible to any person who has installed it.
type personSurfaceModule struct{ id string }

func (m personSurfaceModule) ID() string                              { return m.id }
func (personSurfaceModule) Name() string                              { return "Person App" }
func (personSurfaceModule) Version() string                           { return "1.0.0" }
func (personSurfaceModule) Dependencies() []nexus.Dependency          { return nil }
func (personSurfaceModule) Permissions() []nexus.PermissionDefinition { return nil }
func (m personSurfaceModule) Menus() []nexus.MenuDefinition {
	return []nexus.MenuDefinition{{ID: m.id + "_home", Label: "Home", Path: "/" + m.id, Icon: "box"}}
}
func (personSurfaceModule) RegisterRoutes(chi.Router, func(http.Handler) http.Handler) {}

// gatedPersonSurfaceModule is the same, but declares a MenuPermission — an
// organisation-scoped permission a caller standing in no organisation
// (tenantID == "") can never hold, so it never reaches a personal menu.
type gatedPersonSurfaceModule struct{ personSurfaceModule }

func (m gatedPersonSurfaceModule) MenuPermission() string      { return "personapp.read" }
func (gatedPersonSurfaceModule) RoutePermissionPrefix() string { return "" }

func personCatalogEntry(id string) catalog.CatalogApp {
	return catalog.CatalogApp{
		ID: id, Slug: id, Name: "Person App", Version: "1.0.0",
		Manifest: catalog.Manifest{ID: id, Name: "Person App", Version: "1.0.0", Surfaces: []string{catalog.SurfacePerson}},
	}
}

// A home caller with an installed+enabled person-surface app whose
// MenuPermission is empty sees that app's menu.
func TestAHomeCallerSeesAnInstalledPersonAppWithNoMenuPermission(t *testing.T) {
	mod := personSurfaceModule{id: "io.gerege.nexus.personapp"}
	nexus.Register(mod)

	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{personIDs: []string{mod.ID()}, catalogApps: []catalog.CatalogApp{personCatalogEntry(mod.ID())}},
		"", "user-1", "en", true)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	var found bool
	for _, m := range menus {
		if m.ID == mod.ID()+"_home" {
			found = true
		}
	}
	if !found {
		t.Fatalf("expected the installed person app's menu, got %+v", menus)
	}
}

// The same shape of app, but gated behind a MenuPermission a home caller can
// never hold, is hidden from the personal menu even though it is installed
// and enabled.
func TestAHomeCallerDoesNotSeeAnInstalledPersonAppItHasNoPermissionFor(t *testing.T) {
	mod := gatedPersonSurfaceModule{personSurfaceModule{id: "io.gerege.nexus.personapp.gated"}}
	nexus.Register(mod)

	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{personIDs: []string{mod.ID()}, catalogApps: []catalog.CatalogApp{personCatalogEntry(mod.ID())}},
		"", "user-1", "en", true)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	for _, m := range menus {
		if m.AppID == mod.ID() {
			t.Fatalf("expected the permission-gated person app to be hidden from the personal menu, got %+v in %+v", m, menus)
		}
	}
}

// An organisation caller does not get the person's own screens, nor any
// person-surface app installed for that user — only the organisation's menu.
func TestAnOrganisationCallerGetsNeitherThePersonScreensNorPersonApps(t *testing.T) {
	mod := personSurfaceModule{id: "io.gerege.nexus.personapp"}
	nexus.Register(mod)

	// enabledStore.ids (tenant-enabled) deliberately does not name the person
	// app: an organisation caller is never asked about person installs, so
	// this also proves GetTenantMenus does not fall back to them.
	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{catalogApps: []catalog.CatalogApp{personCatalogEntry(mod.ID())}},
		"tenant", "user-1", "mn", false)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	for _, m := range menus {
		// Messages and services are both kinds' rows, at the person's address; nothing else of /me is.
		shared := m.ID == menu.MessagesItemID || m.ID == menu.ServicesItemID
		if (strings.HasPrefix(m.Path, "/account/") && !shared) || m.AppID == mod.ID() {
			t.Fatalf("expected no person screens or person-app entries for an organisation caller, got %+v in %+v", m, menus)
		}
	}
}

// A tenant can hold an enabled row for an app whose manifest says it has no
// screens in an organisation — installed before the manifest narrowed to the
// person surface. The row is not a reason to draw it; an app on both surfaces
// is still drawn.
func TestAnOrganisationCallerDoesNotSeeAPersonOnlyAppTheTenantHasARowFor(t *testing.T) {
	personOnly := personSurfaceModule{id: "io.gerege.nexus.personapp.tenantrow"}
	nexus.Register(personOnly)
	both := personSurfaceModule{id: "io.gerege.nexus.personapp.both"}
	nexus.Register(both)
	bothEntry := personCatalogEntry(both.ID())
	bothEntry.Manifest.Surfaces = []string{catalog.SurfaceWorkspace, catalog.SurfacePerson}

	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{ids: []string{personOnly.ID(), both.ID()},
			catalogApps: []catalog.CatalogApp{personCatalogEntry(personOnly.ID()), bothEntry}},
		"tenant", "user-1", "en", false)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	var sawBoth bool
	for _, m := range menus {
		if m.AppID == personOnly.ID() {
			t.Fatalf("a person-only app was drawn in an organisation: %+v in %+v", m, menus)
		}
		if m.AppID == both.ID() {
			sawBoth = true
		}
	}
	if !sawBoth {
		t.Fatalf("an app on both surfaces belongs in the organisation's sidebar too: %+v", menus)
	}
}
