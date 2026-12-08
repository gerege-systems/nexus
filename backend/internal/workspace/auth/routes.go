/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth

import "github.com/go-chi/chi/v5"

// PublicRoutes are the sign-in package's routes that answer without a session.
//
// Here rather than in internal/server/app because its service.go was the
// one every feature edited to add a line, and therefore the one every pair of
// pull requests collided in. The composition root decides where this is
// mounted and what stands in front of it; which paths the package serves is
// the package's to say.
func (h *Handlers) PublicRoutes(r chi.Router) {
	r.Post("/auth/logout", h.HandleLogout)
}

// Routes are the sign-in package's routes inside the authenticated group.
func (h *Handlers) Routes(r chi.Router) {
	r.Get("/auth/me", h.HandleMe)
	// Ending the session in front of you needs no proof beyond the
	// cookie; ending the ones you cannot see is a decision about an
	// account, so it sits behind authentication with the rest.
	r.With(RefuseImpersonated).Post("/auth/logout-all", h.HandleLogoutEverywhere)
	// The same, one at a time (self_sessions.go): the caller's open sessions
	// and signed-in devices, and ending one of them by id. Reading is the
	// person's own record; ending one is the decision above, so not for an
	// operator acting as them.
	r.Get("/profile/sessions", h.HandleOwnSessions)
	r.With(RefuseImpersonated).Post("/profile/sessions/{id}/revoke", h.HandleRevokeOwnSession)
	r.With(RefuseImpersonated).Post("/profile/device-grants/{id}/revoke", h.HandleRevokeOwnDeviceGrant)
	// Which organisations this person may act for, and moving the
	// session to one of them. Both cross tenants by definition, so
	// they run on the platform path — see handleTenants.
	r.Get("/auth/tenants", h.HandleTenants)
	// An impersonation is granted for one organisation; the store refuses
	// these for such a session too, this answers before it is asked.
	r.With(RefuseImpersonated).Post("/auth/tenants/active", h.HandleSetActiveTenants)
	r.With(RefuseImpersonated).Post("/auth/switch-tenant", h.HandleSwitchTenant)
}
