/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package access

import (
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// RecoveryRoutes are the two journeys that begin in the operator console and
// finish here, on the hostname the person actually uses. Both are
// unauthenticated by necessity — somebody choosing a password has no session,
// and an operator's console session means nothing on this host — and both are
// single-use tokens with short lives (see recovery.go).
//
// login is the sign-in budget, passed in because it is shared with /auth/login:
// they are credential endpoints, and a token that can be guessed quickly is a
// token that can be guessed.
func (h *Handlers) RecoveryRoutes(r chi.Router, login func(http.Handler) http.Handler) {
	r.Group(func(recovery chi.Router) {
		recovery.Use(login)
		recovery.Post("/auth/credential/redeem-code", h.HandleCredentialRedeemCode)
		recovery.Post("/auth/impersonation/redeem", h.HandleImpersonationRedeem)
	})
}

// Routes are tenant access control, inside the authenticated group.
// Mutations are deliberately admin-only; authorization configuration can
// otherwise be used to self-elevate.
func (h *Handlers) Routes(r chi.Router) {
	r.Route("/admin/access", func(ac chi.Router) {
		ac.Group(func(ar chi.Router) {
			ar.Use(h.authn.RequireAdmin)
			ar.Get("/overview", h.HandleAccessOverview)
			ar.Post("/roles", h.HandleCreateRole)
			ar.Put("/roles/{id}", h.HandleUpdateRole)
			ar.Delete("/roles/{id}", h.HandleDeleteRole)
			ar.Put("/roles/{id}/permissions", h.HandleSetRolePermissions)
			ar.Put("/memberships/{id}/roles", h.HandleSetMembershipRoles)
			// Inviting a person by register number (invitations.go). An
			// operator acting as the administrator may look, not invite: an
			// invitation outlives the impersonation and lets a person in.
			ar.Get("/invitations", h.HandleListInvitations)
			ar.With(auth.RefuseImpersonated).Post("/invitations", h.HandleInvite)
			ar.With(auth.RefuseImpersonated).Delete("/invitations/{id}", h.HandleRevokeInvitation)
		})
		// People asking to join, and the answer. Not under the admin
		// guard the roles have: accepting somebody grants the default
		// role and nothing else, so it is a manager's decision too —
		// the App Store's door is answered by the people who run the
		// organisation, not only by whoever configures its roles.
		decide := h.authn.RequirePermission(PermissionDecideJoinRequests)
		ac.With(decide).Get("/join-requests", h.HandleJoinRequests)
		ac.With(decide).Post("/join-requests/{id}", h.HandleDecideJoinRequest)
		// The organisation's own «Хүсэлт»: what citizens asked of it, what it asked of them (org_requests.go).
		ac.With(decide).Get("/requests/inbox", h.HandleOrgInbox)
		ac.With(decide).Get("/requests/outbox", h.HandleOrgOutbox)
	})
	// The root's: who administers the organisation (root_admins.go). Not
	// under RequireAdmin — a founder is root before anybody is admin.
	h.RootRoutes(r)
}
