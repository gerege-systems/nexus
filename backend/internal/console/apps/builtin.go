/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The apps the console is made of.
 *
 * Two are the console's base: Platform (the platform's health, people and
 * organisations) and Settings (the operator's own account, the platform's
 * configuration and the App Store). Both are always installed, never changed:
 * an operator who could remove Settings could never bring anything back.
 * Ops is the core's own optional app, installed and removed from the store.
 *
 * They are registered with nexus.RegisterConsoleBase, so a distribution can
 * replace any of them by registering its own under the same id.
 */

package apps

import "github.com/gerege-systems/nexus/backend/pkg/nexus"

// BuiltinPrefix is what every core console app's id starts with.
const BuiltinPrefix = "nexus.console."

// The core's console apps.
const (
	PlatformID = BuiltinPrefix + "platform"
	// SettingsID is the tile that holds the App Store; the frontend pins it to
	// the rail's bottom by this id (components/cp/Console.tsx).
	SettingsID = BuiltinPrefix + "settings"
	OpsID      = BuiltinPrefix + "ops"
)

// IsBuiltin reports whether an id names a base app that is always installed
// and never changeable.
func IsBuiltin(id string) bool {
	a, ok := nexus.ConsoleBase(id)
	return ok && !a.Optional()
}

// IsCore reports whether an id names any of the console's base apps,
// optional or not.
func IsCore(id string) bool {
	_, ok := nexus.ConsoleBase(id)
	return ok
}

// Icon names are checked against the lucide export by
// internal/workspace/menu/icons_test.go and drawn by
// frontends/classic/src/shell/icons.generated.ts (npm run icons:generate).
func init() {
	nexus.RegisterConsoleBase(nexus.StaticConsoleApp{Tile: Tile{
		ID: PlatformID, Label: "cp.app.platform", Icon: "layout-grid", Order: 10,
		Sections: []Section{
			// Shown only until the site opens (components/cp/Console.tsx withoutStart).
			{ID: "cp.group.start", Label: "cp.group.start", Items: []Item{
				{Href: "/cp/start", Label: "cp.section.start", Icon: "rocket"},
			}},
			// The operator's own dashboard (the platform's health, /cp, is its tab:
			// frontends/classic/src/portals/admin/console/dashboard-tabs.tsx), then who runs the
			// platform, second, an entry of its own beside it.
			{ID: "cp.group.watch", Label: "cp.group.watch", Items: []Item{
				{Href: "/cp/profile", Exact: true, Label: "cp.section.dashboard", Icon: "gauge"},
				// What calls for the operator — RP applications to decide, the platform's firing alerts — as a person's Inbox is theirs; /cp/rp-applications opens from there.
				{Href: "/cp/inbox", Label: "cp.section.inbox", Icon: "bell-ring"},
				{Href: "/cp/operators", Label: "cp.section.operators", Icon: "shield-check"},
			}},
			// Whom the platform serves: one group, as the operator works through
			// them, rather than a group per noun.
			{ID: "cp.group.manage", Label: "cp.group.manage", Items: []Item{
				{Href: "/cp/tenants", Label: "cp.section.tenants", Icon: "building-2"},
				{Href: "/cp/people", Label: "cp.section.people", Icon: "users"},
			}},
		},
	}})

	// The store's one screen is exact, because the installed apps' own screens
	// live under it (/cp/apps/<slug>) and are claimed by their own tiles.
	nexus.RegisterConsoleBase(nexus.StaticConsoleApp{Tile: Tile{
		ID: SettingsID, Label: "cp.app.settings", Icon: "settings", Order: 1000,
		Sections: []Section{
			{ID: "cp.group.config", Label: "cp.group.config", Items: []Item{
				// The operator's own account first — name, password, e-ID — as a
				// person's Тохиргоо opens on theirs; Settings' row lands here.
				{Href: "/cp/config/account", Label: "cp.section.account", Icon: "user-cog"},
				// How the platform behaves, one page in sections (general, sign-in,
				// AI and its assistant, monitoring, integrations:
				// frontends/classic/src/portals/admin/console/platform-settings.tsx).
				{Href: "/cp/config", Exact: true, Label: "cp.config.platform", Icon: "sliders-horizontal"},
			}},
			{ID: "cp.group.platform", Label: "cp.group.platform", Items: []Item{
				{Href: "/cp/announcements", Label: "cp.section.announcements", Icon: "megaphone"},
			}},
			// In Settings, not Ops: Ops is installed from the store, and a console
			// without it must still be able to take a new core.
			{ID: "cp.group.release", Label: "cp.group.release", Items: []Item{
				{Href: "/cp/ops/updates", Label: "cp.section.updates", Icon: "git-pull-request-arrow"},
			}},
			// The App Store last: Settings' last row in the menu (frontends/classic/src/portals/admin/console/console.tsx).
			{ID: "cp.group.store", Label: "cp.group.store", Items: []Item{
				{Href: "/cp/apps", Exact: true, Label: "cp.apps.title", Icon: "store"},
			}},
		},
	}})

	// ponytail: uninstalling Ops hides its tile; its routes stay mounted in the
	// operator plane, gated by role only, because the Platform front page reads
	// /health, /report-schedules and /backups too. Gate them per route if an
	// uninstalled Ops must also lose its API.
	nexus.RegisterConsoleBase(nexus.StaticConsoleApp{Installable: true, Tile: Tile{
		ID: OpsID, Label: "cp.app.ops", Icon: "server-cog", Order: 30,
		Sections: []Section{
			{ID: "cp.group.monitor", Label: "cp.group.monitor", Items: []Item{
				{Href: "/cp/ops", Exact: true, Label: "cp.section.metrics", Icon: "gauge"},
				{Href: "/cp/ops/alerts", Label: "cp.section.alerts", Icon: "bell-ring"},
				// The same figures over a window (frontends/classic/src/app/cp/ops/monitoring) — here since
				// the monitoring app's own host went (2026-11-28).
				{Href: "/cp/ops/monitoring", Exact: true, Label: "cp.monitor.charts", Icon: "chart-line"},
				{Href: "/cp/ops/monitoring/api", Label: "cp.monitor.api", Icon: "activity"},
				{Href: "/cp/ops/monitoring/external", Label: "cp.section.external", Icon: "globe"},
				{Href: "/cp/ops/monitoring/infra", Label: "cp.section.infra", Icon: "server"},
				// Background jobs and scheduled reports, one screen.
				{Href: "/cp/ops/jobs", Label: "cp.section.jobs_schedules", Icon: "timer"},
			}},
			{ID: "cp.group.report", Label: "cp.group.report", Items: []Item{
				{Href: "/cp/ops/usage", Label: "cp.section.usage", Icon: "bar-chart-3"},
			}},
			{ID: "cp.group.backup", Label: "cp.group.backup", Items: []Item{
				{Href: "/cp/ops/backups", Label: "cp.section.backups", Icon: "database-backup"},
			}},
		},
	}})
}
