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

// AtAddress rewrites the organisation's rows from its id to its address: /org/<id>/… → /org/<address>/….
func AtAddress(menus []nexus.MenuDefinition, tenantID, address string) []nexus.MenuDefinition {
	from, to := "/org/"+tenantID+"/", "/org/"+address+"/"
	for i := range menus {
		if strings.HasPrefix(menus[i].Path, from) {
			menus[i].Path = to + strings.TrimPrefix(menus[i].Path, from)
		}
	}
	return menus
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
	// frontends/classic/src/shell/layout.tsx.
	manifests := map[string]catalog.Manifest{}
	for _, app := range store.GetCatalog() {
		manifests[app.ID] = app.Manifest
	}

	menus := make([]nexus.MenuDefinition, 0)
	// One app, two kinds of workspace. The built-in is drawn for every caller
	// with no installation behind it: Platform. The workspace kind decides what
	// it holds:
	//   - a home holds the person's own screens: their dashboard (the profile and
	//     e-ID are its tabs), and how the shell looks to them. A person has no store — the
	//     apps are an organisation's decision.
	//   - an organisation holds its work (the dashboard, messages, services) and,
	//     in «Удирдлага», what its admins and managers run: the record, the
	//     members and their door, access control, the connectors, the plan's
	//     limits and the App Store (docs/PORTALS.md). HandleMenus hides each from
	//     a member without the right to it.
	label := func(def nexus.MenuDefinition, appID, appName string, appOrder int, appIcon string) nexus.MenuDefinition {
		def.AppID, def.AppName, def.AppOrder, def.AppIcon = appID, appName, appOrder, appIcon
		return localized(def, locale)
	}
	// The tile is named and drawn as the menu's first row is: «Самбар», in a home and an organisation alike.
	platformName, platformIcon := nameFor(dashboard, "Dashboard", locale), "layout-dashboard"
	platform := func(def nexus.MenuDefinition) nexus.MenuDefinition {
		return label(def, coreapps.PlatformID, platformName, platformOrder, platformIcon)
	}
	const platformGroup = "platform_modules"
	// An organisation's screens are addressed under it (/org/<id>/…, the handler puts its slug in: AtAddress; docs/PORTALS.md step 7): a menu
	// row, like a link in a mail, names the organisation it is for.
	orgPath := func(path string) string {
		if tenantID == "" {
			return path
		}
		return "/org/" + tenantID + strings.TrimPrefix(path, "/org")
	}
	if personal {
		menus = append(menus,
			platform(nexus.MenuDefinition{ID: platformGroup, Label: "Personal", Icon: "boxes", Order: 10, Labels: person}),
			platform(nexus.MenuDefinition{ID: "platform_dashboard", ParentID: platformGroup, Label: "Dashboard", Path: "/account/dashboard", Icon: "layout-dashboard", Order: 1, Labels: dashboard}),
			platform(messagesItem(platformGroup, "/account/messages")),
			platform(servicesItem(platformGroup, "/account/services")),
			// The profile and the e-ID record are the dashboard's «Профайл» tab.
			// «Тохиргоо» is a group of its own, as an organisation's is: the profile, the look, the connectors.
			// No App Store: a person installs nothing — the store is an organisation's.
			platform(nexus.MenuDefinition{ID: SettingsGroupID, Label: "My settings", Icon: "settings", Order: 20, Labels: mySettings}),
			platform(nexus.MenuDefinition{ID: "platform_profile", ParentID: SettingsGroupID, Label: "Personal info", Path: "/account/profile", Icon: "user-round", Order: 5, Labels: profileEID}),
			// The phone and the address, each proven by a code.
			platform(nexus.MenuDefinition{ID: "platform_verify", ParentID: SettingsGroupID, Label: "Verification", Path: "/account/settings/verify", Icon: "badge-check", Order: 6, Labels: verify}),
			platform(nexus.MenuDefinition{ID: "platform_appearance", ParentID: SettingsGroupID, Label: "Appearance", Path: "/account/settings/appearance", Icon: "contrast", Order: 20, Labels: lookLanguage}),
			// The organisations the person belongs to (register, join, open) and how they sign in, each a screen of its own.
			platform(nexus.MenuDefinition{ID: "platform_organisations", ParentID: SettingsGroupID, Label: "My organisations", Path: "/account/settings/organisations", Icon: "building-2", Order: 21, Labels: myOrganisations}),
			platform(nexus.MenuDefinition{ID: "platform_security", ParentID: SettingsGroupID, Label: "Security", Path: "/account/settings/security", Icon: "lock", Order: 22, Labels: security}),
			// The person's own Drive, Dropbox and Meet: connected in «Холболт», their files in «Файлын сан»
			// (frontend features/integrations); Token Hub is the assistant's (/work/connectors).
			platform(nexus.MenuDefinition{ID: "platform_integrations", ParentID: SettingsGroupID, Label: "Connections", Path: "/account/settings/integrations", Icon: "link", Order: 25, Labels: connections}),
			platform(nexus.MenuDefinition{ID: "platform_storage", ParentID: SettingsGroupID, Label: "Storage", Path: "/account/settings/storage", Icon: "hard-drive", Order: 26, Labels: storage}),
			// Why and how to install the web app on this device.
			platform(nexus.MenuDefinition{ID: "platform_install", ParentID: SettingsGroupID, Label: "Install as an app", Path: "/account/settings/install", Icon: "monitor-down", Order: 30, Labels: installApp}),
		)
	} else {
		menus = append(menus,
			platform(nexus.MenuDefinition{ID: platformGroup, Label: "Organisation", Icon: "boxes", Order: 10, Labels: organisation}),
			platform(nexus.MenuDefinition{ID: "platform_dashboard", ParentID: platformGroup, Label: "Dashboard", Path: orgPath("/org/dashboard"), Icon: "layout-dashboard", Order: 1, Labels: dashboard}),
			platform(messagesItem(platformGroup, orgPath("/org/messages"))),
			platform(servicesItem(platformGroup, orgPath("/org/services"))),
			// «Удирдлага» is the organisation's control panel, a group of its own beside «Байгууллага»:
			// the record, the members and their door, access, the connectors, the plan, and the
			// App Store last (docs/PORTALS.md, step 3). HandleMenus shows the record and the plan to
			// whoever may manage access, the rest to an administrator, as their APIs are.
			platform(nexus.MenuDefinition{ID: SettingsGroupID, Label: "Management", Icon: "settings", Order: 20, Labels: orgSettings}),
			platform(nexus.MenuDefinition{ID: ProfileItemID, ParentID: SettingsGroupID, Label: "Organisation info", Path: orgPath("/org/settings/general"), Icon: "landmark", Order: 10, Labels: orgProfile}),
			// The members: the access screen with its members tab alone, an admin's.
			platform(nexus.MenuDefinition{ID: MembersItemID, ParentID: SettingsGroupID, Label: "Staff", Path: orgPath("/org/settings/members"), Icon: "users", Order: 11, Labels: membersLabel}),
			platform(nexus.MenuDefinition{ID: JoinItemID, ParentID: SettingsGroupID, Label: "Join QR and form", Path: orgPath("/org/settings/join"), Icon: "qr-code", Order: 12, Labels: joinDoor}),
			platform(nexus.MenuDefinition{ID: ServicesSettingsItemID, ParentID: SettingsGroupID, Label: "Service access", Path: orgPath("/org/settings/services"), Icon: "layout-grid", Order: 14, Labels: serviceAccess}),
			platform(nexus.MenuDefinition{ID: AccessItemID, ParentID: SettingsGroupID, Label: "Roles and access", Path: orgPath("/org/settings/access"), Icon: "users", Order: 15, Labels: membersAccess}),
			platform(nexus.MenuDefinition{ID: ConnectionsItemID, ParentID: SettingsGroupID, Label: "Connections", Path: orgPath("/org/settings/integrations"), Icon: "link", Order: 20, Labels: connections}),
			platform(nexus.MenuDefinition{ID: StorageItemID, ParentID: SettingsGroupID, Label: "Storage", Path: orgPath("/org/settings/storage"), Icon: "hard-drive", Order: 21, Labels: storage}),
			platform(nexus.MenuDefinition{ID: PlanItemID, ParentID: SettingsGroupID, Label: "Plan and limits", Path: orgPath("/org/settings/plan"), Icon: "gauge", Order: 22, Labels: planLabel}),
			platform(nexus.MenuDefinition{ID: APIItemID, ParentID: SettingsGroupID, Label: "API and webhooks", Path: orgPath("/org/settings/api"), Icon: "code", Order: 25, Labels: apiWebhook}),
			platform(nexus.MenuDefinition{ID: StoreItemID, ParentID: SettingsGroupID, Label: "App Store", Path: "/apps", Icon: "store", Order: 30, Labels: storeApp}),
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
		surface := catalog.SurfaceWorkspace
		if personal {
			surface = catalog.SurfacePerson
		}
		for _, item := range mod.Menus() {
			// A module whose one app has both surfaces may name the one an entry
			// is for — a service a citizen starts, or one an organisation does.
			if item.Surface != "" && item.Surface != surface {
				continue
			}
			item.Surface = ""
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
			items = append(items, withValidBadge(mod.ID(), item))
		}
		for _, item := range grouped(items, slug, appName) {
			item.AppID, item.AppName = mod.ID(), appName
			menus = append(menus, localized(item, locale))
		}
		// Stamped afterwards rather than threaded through four construction
		// sites: it is the same answer for every row this module contributed.
		for i := before; i < len(menus); i++ {
			menus[i].AppOrder, menus[i].AppChrome = manifest.Order, manifest.Chrome
			menus[i].AppShortName = manifest.ShortNameFor(locale)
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
			items = append(items, withValidBadge(app.ID, item))
		}
		appName := app.Localized(locale).Name
		for _, item := range grouped(items, app.Slug, appName) {
			item.AppID, item.AppName, item.AppOrder = app.ID, appName, app.Manifest.Order
			item.AppShortName = app.Manifest.ShortNameFor(locale)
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
// pointed at the person tree, /me/frame/<slug>/… (it frames /r/me/<slug>/…), and an entry whose module serves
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

// withValidBadge drops a Badge that is not an API path on this site; the
// shell would fetch it with the caller's session. The entry itself stays.
func withValidBadge(appID string, item nexus.MenuDefinition) nexus.MenuDefinition {
	if err := item.ValidateBadge(); err != nil {
		slog.Warn("menu: an app names a badge that is not an API path", "app_id", appID, "error", err)
		item.Badge = ""
	}
	return item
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
	"/kiosk-admin":     "/apps/kiosk",
	"/kiosk-directory": "/apps/kiosk-directory",
	"/sso-clients":     "/apps/sso-clients",
}

func localized(item nexus.MenuDefinition, locale string) nexus.MenuDefinition {
	item.Label = item.LocalizedLabel(locale)
	if text := item.Descriptions[locale]; text != "" {
		item.Description = text
	}
	// Resolved; the other languages are not the caller's business.
	item.Labels, item.Descriptions = nil, nil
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
		case item.Request:
			// A kind of request, not a screen: it belongs to no group of the menu.
		case placed(item):
			// In one of the platform's places (Place), in no group of the app's.
			item.ParentID = ""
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

// placed reports whether an entry goes to one of the platform's places
// (MenuDefinition.Place); a place the platform does not know is the app's menu.
func placed(item nexus.MenuDefinition) bool {
	switch item.Place {
	case nexus.PlaceInbox, nexus.PlaceOutbox, nexus.PlaceSettings, nexus.PlaceServices:
		return true
	}
	return false
}

// The platform's own settings group: whose settings they are, the person's or the organisation's.
var (
	mySettings  = map[string]string{"mn": "Миний тохиргоо"}
	orgSettings = map[string]string{"mn": "Удирдлага"}
)

// SettingsGroupID is the organisation's «Удирдлага» group. ProfileItemID (the
// record) and PlanItemID (the plan's limits) are shown only to a member who may
// manage the organisation's access (AccessPermission): admin and manager. AccessItemID (roles and access),
// JoinItemID, ConnectionsItemID, StorageItemID, APIItemID, StoreItemID and MembersItemID — the connectors, the API keys
// and webhook, the App Store, the members and the roles, the door — are shown to admins only: their APIs are RequireAdmin.
const (
	SettingsGroupID  = "settings_modules"
	ProfileItemID    = "settings_profile"
	AccessItemID     = "access_settings"
	AccessPermission = "join_requests.manage"
	// ConnectionsItemID is «Холболт»: the Drive, Dropbox and Meet accounts connected, an admin's.
	ConnectionsItemID = "settings_integrations"
	// StorageItemID is «Файлын сан» (Storage): the files in the connected Drives, an admin's, as the connectors are.
	StorageItemID = "settings_storage"
	APIItemID     = "settings_api"
	StoreItemID   = "store_apps"
	// JoinItemID is the organisation's door — its join QR, policy and form — an admin's, as its API is.
	JoinItemID = "settings_join"
	// PlanItemID is «Багц ба хязгаар»: the operator's limits for the organisation and where it stands.
	PlanItemID = "settings_plan"
	// MembersItemID is an organisation's «Ажилтан» (its staff; partners are «Харилцагчид») in «Удирдлага», an admin's as the members tab is.
	MembersItemID = "platform_members"
	// MessagesItemID is «Харилцагчид»: a citizen's and an organisation's conversations, partners and requests.
	MessagesItemID = "platform_messages"
	// ServicesSettingsItemID is «Удирдлага» › «Үйлчилгээний хүртээл»: who each
	// service is for (00204), an administrator's as its API is.
	ServicesSettingsItemID = "settings_services"
	// ServicesItemID is «Үйлчилгээ»: the apps' services for a citizen.
	ServicesItemID = "platform_services"
)

// platformOrder puts Platform first, before every app that asked for a place.
const platformOrder = 1

var (
	messages        = map[string]string{"mn": "Харилцагчид"}
	serviceAccess   = map[string]string{"mn": "Үйлчилгээний хүртээл"}
	services        = map[string]string{"mn": "Үйлчилгээ"}
	profileEID      = map[string]string{"mn": "Миний мэдээлэл"}
	verify          = map[string]string{"mn": "Баталгаажуулалт"}
	installApp      = map[string]string{"mn": "Апп болгож суулгах"}
	lookLanguage    = map[string]string{"mn": "Харагдах байдал"}
	connections     = map[string]string{"mn": "Холболт"}
	myOrganisations = map[string]string{"mn": "Харьяалагдах байгууллага"}
	security        = map[string]string{"mn": "Аюулгүй байдал"}
	storage         = map[string]string{"mn": "Файлын сан"}
	apiWebhook      = map[string]string{"mn": "API ба Webhook"}
	orgProfile      = map[string]string{"mn": "Байгууллагын мэдээлэл"}
	joinDoor        = map[string]string{"mn": "Элсэх QR ба маягт"}
	membersAccess   = map[string]string{"mn": "Дүр ба эрх"}
	membersLabel    = map[string]string{"mn": "Ажилтан"}
	planLabel       = map[string]string{"mn": "Багц ба хязгаар"}
	storeApp        = map[string]string{"mn": "Апп Дэлгүүр"}
	person          = map[string]string{"mn": "Хувь хүн"}
	organisation    = map[string]string{"mn": "Байгууллага"}
	dashboard       = map[string]string{"mn": "Самбар"}
)

// messagesItem is «Харилцагчид», in either workspace, as a messenger has it: the conversations, the
// partners and the requests both ways as filters of one list (frontend features/messages). At the
// workspace's own address: a person's /me/messages, an organisation's /org/<slug>/messages.
func messagesItem(group, path string) nexus.MenuDefinition {
	return nexus.MenuDefinition{ID: MessagesItemID, ParentID: group, Label: "Contacts", Path: path, Icon: "message-circle", Order: 4, Labels: messages}
}

// servicesItem is «Үйлчилгээ», in either workspace: every service the
// installed apps offer a citizen (MenuDefinition.Place "services"), as cards.
func servicesItem(group, path string) nexus.MenuDefinition {
	return nexus.MenuDefinition{ID: ServicesItemID, ParentID: group, Label: "Services", Path: path, Icon: "layout-grid", Order: 5, Labels: services}
}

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
