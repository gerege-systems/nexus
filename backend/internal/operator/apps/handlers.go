/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package apps

import (
	"context"
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

func (s *Service) handleList(w http.ResponseWriter, r *http.Request) {
	listed, err := s.List(r.Context())
	if err != nil {
		operator.Fail(w, err, "could not read the apps", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"apps": listed})
}

func (s *Service) handleMenus(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	tiles, err := s.Menus(r.Context(), sess, nexus.LocaleFromRequest(r))
	if err != nil {
		operator.Fail(w, err, "could not read the console's apps", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"apps": tiles})
}

func (s *Service) handleHistory(w http.ResponseWriter, r *http.Request) {
	entries, err := s.audit(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		operator.Fail(w, err, "could not read the app's history", refusals...)
		return
	}
	if entries == nil {
		entries = []operator.AuditEntry{}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"entries": entries})
}

// Routes are this screen's. Reading is every operator's; every write asks for
// settings.write — installing an app changes what the platform shows, not what
// it runs — and the second factor, like the rest of the platform's configuration.
func (s *Service) Routes(r chi.Router) {
	r.Get("/apps", s.handleList)
	r.Get("/apps/menus", s.handleMenus)
	r.With(s.op.RequireCapability(operator.CapAuditRead)).Get("/apps/{id}/history", s.handleHistory)
	write := r.With(s.op.RequireCapability(operator.CapSettingsWrite))
	write.Post("/apps/{id}/install", operator.Act("id", "could not install the app", "saved", s.Install, refusals...))
	write.Post("/apps/{id}/upgrade", operator.Act("id", "could not upgrade the app", "saved", s.Upgrade, refusals...))
	write.Post("/apps/{id}/enable", s.setEnabled("could not enable the app", true))
	write.Post("/apps/{id}/disable", s.setEnabled("could not disable the app", false))
	write.Delete("/apps/{id}", operator.Act("id", "could not uninstall the app", "saved", s.Uninstall, refusals...))
}

func (s *Service) setEnabled(doing string, enabled bool) http.HandlerFunc {
	return operator.Act("id", doing, "saved", func(ctx context.Context, sess operator.Session, id, reason string) error {
		return s.SetEnabled(ctx, sess, id, enabled, reason)
	}, refusals...)
}

// MountModules mounts every compiled-in console app's API under
// /apps/{its id}, behind this screen's gate. Called by the console after Routes,
// in the same signed-in group: chi matches a literal segment before a
// parameter, so an app id never collides with /apps/{id}/install.
//
// The gate is applied twice: r.Use(gate) here closes every route under the
// mount regardless of what the module does with it, and the same gate is
// still handed to RegisterConsoleRoutes so the SDK contract is unchanged. A
// module that also wraps its own routes in it is not asked to check twice at
// runtime; one that forgets to is still covered by the mount.
func (s *Service) MountModules(r chi.Router) {
	for _, m := range nexus.List() {
		app, ok := m.(nexus.ConsoleApp)
		if !ok {
			continue
		}
		id := m.ID()
		gate := s.Gate(id, app.ConsoleCapability())
		r.Route("/apps/"+id, func(r chi.Router) {
			r.Use(gate)                        // chi allows Use before any route is added
			app.RegisterConsoleRoutes(r, gate) // still passed, so the SDK contract is unchanged
		})
	}
	// A base app a distribution registered may bring an API of its own. The
	// core's mount nothing, and an empty mount is not a route worth listing.
	for _, app := range nexus.ConsoleBases() {
		id := app.ConsoleTile().ID
		gate := s.Gate(id, app.ConsoleCapability())
		sub := chi.NewRouter()
		sub.Use(gate)
		app.RegisterConsoleRoutes(sub, gate)
		if len(sub.Routes()) > 0 {
			r.Mount("/apps/"+id, sub)
		}
	}
}

// MountPages mounts every compiled-in console app's own pages
// (nexus.ConsolePageServer) under /{its slug}, behind the same gate as its
// API. Called on /r/cp in the signed-in group; the console draws
// /cp/apps/<slug>/<rest> as a frame of /r/cp/<slug>/<rest>.
func (s *Service) MountPages(r chi.Router) {
	for _, m := range nexus.List() {
		app, ok := m.(nexus.ConsoleApp)
		pages, serves := m.(nexus.ConsolePageServer)
		if !ok || !serves {
			continue
		}
		gate := s.Gate(m.ID(), app.ConsoleCapability())
		r.Route("/"+nexus.AppSlug(m.ID()), func(r chi.Router) {
			r.Use(gate)
			pages.RegisterConsolePages(r, gate)
		})
	}
}
