/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall

import (
	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// Routes are the store screens' routes, inside the authenticated group: the
// sidebar, a person's own App Store and the organisation's.
//
// The gate every module's routes sit behind is not here — it is GateMiddleware,
// applied by the composition root to each module as it is mounted.
func (h *Handlers) Routes(r chi.Router) {
	r.Get("/menus", h.HandleMenus)
	r.Get("/menus/requests", h.HandleRequestKinds)

	// Opening a mini app: where its frame points and who opened it. Any
	// signed-in person; the handler checks the app is installed for them.
	r.Post("/miniapps/{slug}/launch", h.HandleLaunchMiniApp)

	// A package app's API and screens, forwarded to its container. Any
	// signed-in person; the handler checks the app is installed for them.
	// CONNECT and TRACE are not an app's to answer.
	for _, method := range []string{"GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"} {
		r.MethodFunc(method, "/apps/{slug}/*", h.HandlePackage)
	}

	// A person's own App Store — installed against the caller, not
	// against a tenant. Every signed-in user, in an organisation or
	// none: installing a person-surface app for yourself needs no
	// administrator's say-so. See appinstall/person_*.go.
	//
	// The person's own, so an operator acting as them may look and change
	// nothing: what is installed for somebody outlives the impersonation.
	// Every /person/apps route belongs in this group — a write mounted outside
	// it fails internal/server/app's TestPersonAppWritesRefuseAnImpersonatedSession.
	r.Group(func(pr chi.Router) {
		pr.Use(auth.RefuseImpersonatedWrites)
		pr.Get("/person/apps", h.HandleListPersonApps)
		pr.Get("/person/apps/{slug}/history", h.HandlePersonAppHistory)
		pr.Post("/person/apps/{slug}/install", h.HandleInstallPersonApp)
		pr.Post("/person/apps/{slug}/upgrade", h.HandleUpgradePersonApp)
		pr.Post("/person/apps/{slug}/enable", h.HandleEnablePersonApp)
		pr.Post("/person/apps/{slug}/disable", h.HandleDisablePersonApp)
		pr.Delete("/person/apps/{slug}", h.HandleUninstallPersonApp)
	})

	// Store — reads are open to any tenant member, mutations are
	// tenant-administrator only. Previously every authenticated user
	// could install, enable or disable apps for the whole tenant.
	r.Get("/store/apps", h.HandleListStoreApps)
	r.Get("/store/apps/{slug}", h.HandleGetStoreApp)
	r.Get("/installed-apps", h.HandleListInstalledApps)
	// What changed in an app, and what this organisation did about it.
	// A member-level read on purpose: "why did this move" is asked by
	// the people using the app, and the answer names nobody outside
	// their own tenant.
	r.Get("/store/apps/{slug}/history", h.HandleAppHistory)

	r.Group(func(ar chi.Router) {
		ar.Use(h.authn.RequireAdmin)
		ar.Post("/store/apps/{slug}/install", h.HandleInstallApp)
		ar.Post("/store/apps/{slug}/upgrade", h.HandleUpgradeApp)
		// Whether an app follows the catalogue on its own. Reading it
		// is part of the installed-apps list; deciding it is
		// administrative, like every other store mutation.
		ar.Post("/store/apps/{slug}/auto-update", h.HandleSetAutoUpdate)
		// Asking the registry for a new catalogue on demand. Admin-only
		// like the rest: it reaches out of this deployment and changes
		// what every tenant on it is offered.
		ar.Post("/admin/store/sync", h.HandleSyncCatalog)
		// Where the catalogue comes from and how the last refresh
		// went. A read, but an administrative one: it names the
		// registry and reports its failures.
		ar.Get("/admin/store/status", h.HandleCatalogStatus)
		// The whole store in one view: which versions the binary, the
		// catalogue and this tenant each hold, and where they disagree.
		// It is what makes a stale catalogue visible — from every other
		// screen a week-old one looks exactly like a current one.
		ar.Get("/admin/store/overview", h.HandleStoreOverview)
		ar.Post("/store/apps/{slug}/enable", h.HandleEnableApp)
		ar.Post("/store/apps/{slug}/disable", h.HandleDisableApp)
	})
}

// PublicRoutes are mounted outside the session: what a package app serves to
// anybody (HandlePackagePublic). Reads only.
func (h *Handlers) PublicRoutes(r chi.Router) {
	r.Get("/apps/{slug}/public/*", h.HandlePackagePublic)
	r.Head("/apps/{slug}/public/*", h.HandlePackagePublic)
}
