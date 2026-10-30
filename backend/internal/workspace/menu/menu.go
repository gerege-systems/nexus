package menu

import (
	"context"
	"log/slog"
	"sort"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/workspace/coreapps"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// defaultMenuOrder is where an entry sits when its module expresses no
// preference: after anything that asked to come first, before the blueprint
// entries, which start at 20.
const defaultMenuOrder = 10

type InstalledAppStore interface {
	GetEnabledAppIDsForTenant(context.Context, string) ([]string, error)
	// GetEnabledAppIDsForPerson is the person-surface counterpart, keyed by the
	// caller's own user id rather than a tenant — see appinstall.PersonStore.
	GetEnabledAppIDsForPerson(context.Context, string) ([]string, error)
	// GetCatalog is what external apps are read from. They have no compiled
	// module to ask for menus, so their manifest is the only place their
	// navigation exists.
	GetCatalog() []catalog.CatalogApp
}

// GetTenantMenus builds the menu for one caller. personal == true is a
// personal caller — either a personal workspace (kind='personal', which has a
// real tenant id) or a session standing in no organisation at all — and gets
// their own screens plus any person-surface app a distribution installs for
// everyone (DefaultPersonApps); personal == false is an organisation caller
// and gets its installed workspace apps. The caller decides which
// by the workspace kind rather than by tenantID == "": a personal workspace
// carries a tenant id too, so keying off an empty id put the organisation app
// in every personal home's sidebar.
func GetTenantMenus(ctx context.Context, store InstalledAppStore, tenantID, userID, locale string, personal bool) ([]nexus.MenuDefinition, error) {
	var enabledIDs []string
	var err error
	if personal {
		enabledIDs, err = store.GetEnabledAppIDsForPerson(ctx, userID)
	} else {
		enabledIDs, err = store.GetEnabledAppIDsForTenant(ctx, tenantID)
	}
	if err != nil {
		return nil, err
	}
	enabled := map[string]bool{}
	for _, id := range enabledIDs {
		enabled[id] = true
	}
	// The manifests, by app id. What the shell needs from them is where an app
	// sits in the rail and whether it is drawn as part of the shell at all —
	// both properties of the app, both of which used to be lists in
	// frontend/src/shell/layout.tsx.
	manifests := map[string]catalog.Manifest{}
	for _, app := range store.GetCatalog() {
		manifests[app.ID] = app.Manifest
	}

	menus := make([]nexus.MenuDefinition, 0)
	// One app, two kinds of workspace. The built-ins are drawn for every caller
	// with no installation behind them: Platform and Settings (the shell pins
	// Settings to the rail's bottom by its id, StoreAppID). The workspace kind
	// decides what they hold:
	//   - a home holds the person's own screens: their dashboard (the profile and
	//     eID are its tabs), and how the shell looks to them. A person has no store — the
	//     apps are an organisation's decision.
	//   - an organisation holds what its admins and managers run: its dashboard
	//     (the profile is its tab), access control and the App Store. HandleMenus hides
	//     each from a member without the right to it.
	label := func(def nexus.MenuDefinition, appID, appName string, appOrder int, appIcon string) nexus.MenuDefinition {
		def.AppID, def.AppName, def.AppOrder, def.AppIcon = appID, appName, appOrder, appIcon
		return localized(def, locale)
	}
	platformName, settingsName := nameFor(platformLabels, "Platform", locale), nameFor(groupSettings, "Settings", locale)
	platform := func(def nexus.MenuDefinition) nexus.MenuDefinition {
		return label(def, coreapps.PlatformID, platformName, platformOrder, "layout-grid")
	}
	builtin := func(def nexus.MenuDefinition) nexus.MenuDefinition {
		return label(def, StoreAppID, settingsName, storeOrder, "settings")
	}
	const platformGroup = "platform_modules"
	if personal {
		menus = append(menus,
			platform(nexus.MenuDefinition{ID: platformGroup, Label: "My home", Icon: "boxes", Order: 10, Labels: myHome}),
			platform(nexus.MenuDefinition{ID: "platform_dashboard", ParentID: platformGroup, Label: "Dashboard", Path: "/account/dashboard", Icon: "gauge", Order: 10, Labels: dashboard}),
			// The profile and the eID record are the dashboard's «Профайл»
			// tab; neither has an entry of its own. The person's settings —
			// how the shell looks to them — sit under the dashboard in the same
			// group, not in a Settings app of their own: a home has nothing else
			// to set.
			platform(nexus.MenuDefinition{ID: "platform_appearance", ParentID: platformGroup, Label: "Settings", Path: "/account/settings", Icon: "settings", Order: 20, Labels: groupSettings}),
		)
	} else {
		menus = append(menus,
			platform(nexus.MenuDefinition{ID: platformGroup, Label: "Organisation", Icon: "boxes", Order: 10, Labels: organisation}),
			platform(nexus.MenuDefinition{ID: "platform_dashboard", ParentID: platformGroup, Label: "Dashboard", Path: "/organisation/dashboard", Icon: "gauge", Order: 10, Labels: dashboard}),
			// The organisation's profile is its dashboard's Профайл tab. Its
			// settings — access control and the connectors — are a group of
			// their own, «Тохиргоо»; HandleMenus hides each by its id,
			// whichever app carries it, and the group when it is left empty.
			platform(nexus.MenuDefinition{ID: SettingsGroupID, Label: "Settings", Icon: "settings", Order: 15, Labels: groupSettings}),
			platform(nexus.MenuDefinition{
				ID: AccessItemID, ParentID: SettingsGroupID, Label: "Access control", Path: "/settings/access", Icon: "shield-check", Order: 20,
				Labels: map[string]string{
					"mn": "Хандалтын тохиргоо", "ar": "إعدادات الوصول", "zh": "访问设置", "fr": "Contrôle d’accès", "ru": "Настройки доступа", "es": "Control de acceso"},
			}),
			// The connectors (internal/workspace/integration): Google Drive,
			// Dropbox, Google Meet and webhooks. Administrator-only, as its API is.
			platform(nexus.MenuDefinition{
				ID: IntegrationsItemID, ParentID: SettingsGroupID, Label: "Integrations", Path: "/settings/integrations", Icon: "plug", Order: 30,
				Labels: map[string]string{
					"mn": "Холболтууд", "ar": "التكاملات", "zh": "集成", "fr": "Intégrations", "ru": "Интеграции", "es": "Integraciones"},
			}),
			// What is left in Settings is the App Store.
			builtin(nexus.MenuDefinition{ID: StoreGroupID, Label: "App Store", Icon: "store", Order: 20, Labels: storeApp}),
			builtin(nexus.MenuDefinition{ID: "store_apps", ParentID: StoreGroupID, Label: "Apps", Path: "/apps", Icon: "layout-grid", Order: 10, Labels: storeApps}),
		)
	}
	for _, mod := range nexus.List() {
		if !enabled[mod.ID()] {
			continue
		}
		manifest := manifests[mod.ID()]
		if personal {
			// A personal caller only sees their own person-surface apps, and
			// only the ones nobody's workspace membership is needed for: a
			// module that declares a MenuPermission is gated by organisation
			// RBAC, which a caller standing in no organisation can never hold.
			// See nexus.AccessPolicy.
			if !manifest.HasSurface(catalog.SurfacePerson) || nexus.MenuPermissionOf(mod) != "" {
				continue
			}
		} else if !manifest.HasSurface(catalog.SurfaceWorkspace) {
			// An organisation's sidebar is the workspace surface's. A tenant can
			// still hold an enabled row for an app that has no screens there —
			// installed before its manifest narrowed to the person surface, or
			// by a default-apps sweep that did not ask — and a row is not a
			// reason to draw a person's app inside an organisation. No manifest
			// at all means workspace, so this passes every app that never said.
			continue
		}
		// A module with no blueprint still has screens: the ones it registers
		// itself. Skipping it outright is how an app ships with three working
		// pages and nothing in the sidebar pointing at them, which is exactly
		// what happened to the organisation app — a blueprint lists the entries
		// still to be built, so having none of those is an ordinary state, not
		// a reason to go unlisted.
		slug := nexus.AppSlug(mod.ID())
		before := len(menus)
		// A module that carries its name in seven languages says so; the rest
		// are named as they compiled.
		appName := mod.Name()
		if named, ok := mod.(interface{ LocalizedName(string) string }); ok {
			appName = named.LocalizedName(locale)
		}
		items := make([]nexus.MenuDefinition, 0, len(mod.Menus()))
		for _, item := range mod.Menus() {
			// Anything the module declared — the order, the label, the group —
			// stays as it declared it. The order used to be overwritten with 10
			// for every entry, which left the organisation app's screens sorting
			// equal and coming out in whatever order the sort happened to leave
			// them, changing between builds.
			if item.Frame != "" {
				path, ok := framePath(mod, item, personal)
				if !ok {
					continue
				}
				item.Path = path
			}
			item.Path = appsPath(item.Path)
			items = append(items, item)
		}
		for _, item := range grouped(items, slug, appName) {
			item.AppID, item.AppName = mod.ID(), appName
			menus = append(menus, localized(item, locale))
		}
		// Stamped afterwards rather than threaded through four construction
		// sites: it is the same answer for every row this module contributed.
		for i := before; i < len(menus); i++ {
			menus[i].AppOrder, menus[i].AppChrome = manifest.Order, manifest.Chrome
		}
	}
	// External apps and packages: no Go module behind them, so what they
	// contribute is exactly what their manifest declares — an external app's
	// usually one entry pointing out of this platform, a package's its screens
	// under /app/<slug>.
	for _, app := range store.GetCatalog() {
		if app.Manifest.IsCompiled() || !enabled[app.ID] {
			continue
		}
		if personal && !app.Manifest.HasSurface(catalog.SurfacePerson) {
			continue
		}
		if !personal && !app.Manifest.HasSurface(catalog.SurfaceWorkspace) {
			continue
		}
		// No Chrome: ValidateManifest refuses it on an external app, which runs
		// somewhere else and cannot be part of this shell. A mini app (embed
		// "iframe") opens inside the shell, in the frame the /apps/ext screen
		// draws, rather than in a tab of its own.
		miniApp := app.Manifest.External != nil && app.Manifest.External.Embed == "iframe"
		items := make([]nexus.MenuDefinition, 0, len(app.Manifest.Menus))
		surface := catalog.SurfaceWorkspace
		if personal {
			surface = catalog.SurfacePerson
		}
		for _, item := range app.Manifest.Menus {
			if item.Surface != "" && item.Surface != surface {
				continue
			}
			item.Surface = ""
			if miniApp && item.ExternalURL != "" {
				item.Path, item.ExternalURL = "/apps/ext/"+app.Slug, ""
			}
			// A package's screens mount in the shell under its own prefix.
			if app.Manifest.IsPackage() && item.Path != "" {
				item.Path = "/apps/" + app.Slug + item.Path
			}
			items = append(items, item)
		}
		appName := app.Localized(locale).Name
		for _, item := range grouped(items, app.Slug, appName) {
			item.AppID, item.AppName, item.AppOrder = app.ID, appName, app.Manifest.Order
			menus = append(menus, localized(item, locale))
		}
	}

	// Stable, so entries that share an order keep the order their module
	// declared them in rather than one the sort invented.
	sort.SliceStable(menus, func(i, j int) bool {
		if menus[i].AppID != menus[j].AppID {
			return menus[i].AppID < menus[j].AppID
		}
		if menus[i].ParentID != menus[j].ParentID {
			return menus[i].ParentID < menus[j].ParentID
		}
		return menus[i].Order < menus[j].Order
	})
	return menus, nil
}

// framePath is where the shell draws a module page (MenuDefinition.Frame):
// its frame screen, /apps/frame/<the path under /r/>. A personal caller is
// pointed at the person tree, /account/frame/<slug>/… (it frames /r/me/<slug>/…), and an entry whose module serves
// no pages on the caller's surface — or names a page that is not its own — has
// nowhere to go and is left out.
func framePath(mod nexus.Module, item nexus.MenuDefinition, personal bool) (string, bool) {
	if err := item.ValidateFrame(mod.ID()); err != nil {
		slog.Error("menu: a module names a page that is not its own", "app_id", mod.ID(), "error", err)
		return "", false
	}
	rest := strings.TrimPrefix(item.Frame, "/r")
	if personal {
		_, ok := mod.(nexus.PersonPageServer)
		return "/account/frame" + rest, ok
	}
	_, ok := mod.(nexus.PageServer)
	return "/apps/frame" + rest, ok
}

// appsPath moves a compiled module's screen to /apps/… where the shell serves
// it now: /module/… (1.81.0) and four apps' landing pages that stood at the
// root (1.82.0). Modules built elsewhere still declare the old addresses; the
// frontend redirects them too, but a menu that points at a redirect is never
// the current page, so they are rewritten here once for all of them.
func appsPath(path string) string {
	if rest, ok := strings.CutPrefix(path, "/module/"); ok {
		return "/apps/" + rest
	}
	bare, query, _ := strings.Cut(path, "?")
	if moved, ok := movedLandings[bare]; ok {
		if query != "" {
			return moved + "?" + query
		}
		return moved
	}
	return path
}

var movedLandings = map[string]string{
	"/documents":       "/apps/documents",
	"/kiosk-admin":     "/apps/kiosk",
	"/kiosk-directory": "/apps/kiosk-directory",
	"/sso-clients":     "/apps/sso-clients",
}

func localized(item nexus.MenuDefinition, locale string) nexus.MenuDefinition {
	item.Label = item.LocalizedLabel(locale)
	// Resolved; the other languages are not the caller's business.
	item.Labels = nil
	return item
}

// isGroup is a heading rather than a screen: an entry that goes nowhere and
// hangs under nothing.
func isGroup(item nexus.MenuDefinition) bool {
	return item.Path == "" && item.ExternalURL == "" && item.Frame == "" && item.ParentID == ""
}

// grouped hangs one app's entries under the groups the app named for them.
// There are no headers of the platform's own: an app calls its groups what is
// in them (docs/MODULES.md, «Цэсний бүлэг»). An entry that names no group, or
// a group that is not this app's, goes into one named after the app, made only
// when something needs it — the same reading the console gives ConsoleMenus
// (internal/console/apps.tileOf).
//
// Group ids are the app's own words ("documents", "setup"), so two apps can
// both have one called "settings"; they are prefixed with the app's slug to
// stay apart in the one list the shell receives.
func grouped(items []nexus.MenuDefinition, slug, appName string) []nexus.MenuDefinition {
	groups := map[string]bool{}
	for _, item := range items {
		if isGroup(item) {
			groups[item.ID] = true
		}
	}
	fallback := slug + "_menu"
	out := make([]nexus.MenuDefinition, 0, len(items)+1)
	orphans := false
	for _, item := range items {
		switch {
		case isGroup(item):
			item.ID = slug + ":" + item.ID
		case groups[item.ParentID]:
			item.ParentID = slug + ":" + item.ParentID
		default:
			item.ParentID, orphans = fallback, true
		}
		if item.Order == 0 {
			item.Order = defaultMenuOrder
		}
		out = append(out, item)
	}
	if orphans {
		out = append(out, nexus.MenuDefinition{ID: fallback, Label: appName, Icon: "boxes", Order: 1})
	}
	return out
}

// groupSettings names the platform's own «Тохиргоо»: the Settings app's name
// and the home's settings entry.
var groupSettings = map[string]string{
	"mn": "Тохиргоо", "ar": "الإعدادات", "zh": "设置", "fr": "Paramètres", "ru": "Настройки", "es": "Configuración"}

// StoreAppID is the Settings built-in, which holds the App Store. No
// app_installations row backs it and none can remove it — it is where the rest
// are installed from. The id predates the name; the shells pin it by id.
const StoreAppID = "nexus.store"

// AccessItemID is Settings' access-control entry, shown only to a member who
// may manage the organisation's access (AccessPermission): admin and manager.
// StoreGroupID is the App Store's group and IntegrationsItemID the connectors,
// both shown to admins only — their APIs are RequireAdmin.
const (
	AccessItemID = "access_settings"
	// SettingsGroupID is the organisation's «Тохиргоо» group: access control
	// and the connectors.
	SettingsGroupID    = "platform_settings"
	AccessPermission   = "join_requests.manage"
	IntegrationsItemID = "settings_integrations"
	StoreGroupID       = "store_modules"
)

// platformOrder puts Platform first; storeOrder is past every app that asked
// for a place. The shell pins Settings to the rail's bottom by id anyway, this
// only keeps other readers of /menus (the native shells) from putting it first.
const (
	platformOrder = 1
	storeOrder    = 1000
)

var (
	storeApps = map[string]string{
		"mn": "Аппууд", "ar": "التطبيقات", "zh": "应用", "fr": "Applications", "ru": "Приложения", "es": "Aplicaciones"}
	storeApp = map[string]string{
		"mn": "Апп Дэлгүүр", "ar": "متجر التطبيقات", "zh": "应用商店", "fr": "App Store", "ru": "Магазин приложений", "es": "Tienda de aplicaciones"}
	platformLabels = map[string]string{
		"mn": "Платформ", "ar": "المنصة", "zh": "平台", "fr": "Plateforme", "ru": "Платформа", "es": "Plataforma"}
	myHome = map[string]string{
		"mn": "Миний гэр", "ar": "مساحتي", "zh": "我的空间", "fr": "Mon espace", "ru": "Мой дом", "es": "Mi espacio"}
	organisation = map[string]string{
		"mn": "Байгууллага", "ar": "المنظمة", "zh": "组织", "fr": "Organisation", "ru": "Организация", "es": "Organización"}
	dashboard = map[string]string{
		"mn": "Хянах самбар", "ar": "لوحة التحكم", "zh": "仪表盘", "fr": "Tableau de bord", "ru": "Панель управления", "es": "Panel"}
)

// nameFor resolves a locale label the same way LocalizedLabel does, for the
// one field (AppName) that a MenuDefinition does not localize on its own.
func nameFor(labels map[string]string, fallback, locale string) string {
	if label, ok := labels[locale]; ok && label != "" {
		return label
	}
	return fallback
}

// futureDefinition turned a blueprint entry into a menu row until 2026-08-23.
// A module declares its own entries now, in whichever of its two groups it
// means — see nexus.MenuDefinition.Group — and internal/workspace/menu no longer
// holds a table of screens keyed by app id that only this repository's apps
// could appear in.
