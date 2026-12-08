/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package profile

import (
	"net/http"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/go-chi/chi/v5"
)

// Routes are both screens' routes, inside the authenticated group.
//
// login is the sign-in budget, shared with /auth/login because a guessed
// "current" password is the same attack. eidRecord budgets the reads that
// spend the platform's credential at the e-ID CA. requireAdmin is passed in rather than
// reached for: these handlers hold no sign-in package of their own, and a
// guard is all they need from it.
func (h *Handlers) Routes(r chi.Router, login, eidRecord, requireAdmin func(http.Handler) http.Handler) {
	// A person's own record: which identities are linked to this
	// account and what each provider said. Inside the authenticated
	// group and answering only for the caller — see profile_handlers.go.
	r.Get("/profile", h.HandleProfile)
	// The same shape the console gives its own operators: the
	// account, the last sign-in, the e-ID link, the caller's own
	// trail in the workspace they are standing in. See dashboard.go.
	r.Get("/profile/dashboard", h.HandleDashboard)
	// A password, a username and the second step for them are ways in that the core ships off (e-ID is
	// the way in): their routes answer only where a distribution switched auth.username_login on. Taking
	// the second step off stays open, so nobody is left holding one they cannot remove.
	// The caller's own password, and only the caller's own — see
	// password.go for why the current one is asked for. Rate-limited
	// like every other credential route: a guessed "current" password
	// is exactly what /auth/login is guarded against.
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/password", auth.RequireSignInMethod(auth.MethodUsername, h.HandleChangePassword))
	// The caller's own username, which signs in wherever the e-mail
	// address does — see username.go.
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/username", auth.RequireSignInMethod(auth.MethodUsername, h.HandleSetUsername))
	// The caller's own e-mail address, proven by a code mailed to the new one
	// — see email.go. On the sign-in budget: confirming takes a code.
	r.Get("/profile/email", h.HandleGetEmail)
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/email/start", h.HandleStartEmailChange)
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/email/confirm", h.HandleConfirmEmailChange)
	// The caller's own phone number, proven by a code sent to it by SMS — see
	// phone.go. On the sign-in budget like the address: confirming takes a code.
	r.Get("/profile/phone", h.HandleGetPhone)
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/phone/start", h.HandleStartPhone)
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/phone/confirm", h.HandleConfirmPhone)
	r.With(auth.RefuseImpersonated).Delete("/profile/phone", h.HandleRemovePhone)
	// The caller's own second factor for password sign-in — see
	// twofactor.go. On the sign-in budget: confirm and disable take a code.
	r.Get("/profile/2fa", h.HandleTwoFactorStatus)
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/2fa/setup", auth.RequireSignInMethod(auth.MethodUsername, h.HandleTwoFactorSetup))
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/2fa/confirm", auth.RequireSignInMethod(auth.MethodUsername, h.HandleTwoFactorConfirm))
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/2fa/disable", h.HandleTwoFactorDisable)
	// A new set of recovery codes, behind a current code like disable.
	r.With(login).With(auth.RefuseImpersonated).Post("/profile/2fa/recovery-codes", h.HandleRecoveryCodesRegenerate)
	// The same person's record at the e-ID CA — read through the
	// relying-party credential, addressed by the e-ID they linked. Not
	// to an operator acting as them: this is the citizen's record at the
	// CA — their children, their devices, their certificates — and not
	// the organisation's work the impersonation was granted for.
	r.With(eidRecord, auth.RefuseImpersonated).Get("/profile/eid/{resource}", h.HandleEIDPerson)
	// What the signed-in person prefers, wherever they are. No
	// permission: these are the caller's own settings, and a person who
	// cannot read their own language preference has nothing to be
	// protected from. It used to be an endpoint of the organisation
	// app, which made a person's language something their employer
	// could uninstall.
	r.Get("/profile/preferences", h.HandleGetPreferences)
	r.Put("/profile/preferences", h.HandleUpdatePreferences)

	// The organisation's own legal identity. A platform route rather
	// than an app one: the control plane and the SSO consent screen
	// both read it, and neither has an opinion about
	// which apps this tenant installed. Reading is open to any member —
	// the name is on the sidebar already; writing is administrative,
	// because these fields print on documents.
	r.Get("/tenant/profile", h.HandleGetTenantProfile)
	// The organisation's front page: counts for any member, the
	// organisation-wide trail for an administrator.
	r.Get("/tenant/profile/dashboard", h.HandleTenantDashboard)
	// The organisation's limits and where it stands against them (tenant_plan.go): any member.
	r.Get("/tenant/plan", h.HandleTenantPlan)
	r.With(requireAdmin).Put("/tenant/profile", h.HandleUpdateTenantProfile)
	// The organisations that name this one as their parent, and this
	// organisation's answer to each (parent_link.go). Administrative like
	// the profile, whose parent field is the other end of the same link;
	// and not for an operator acting as the administrator, because the
	// answer is given to another organisation and outlives the session.
	r.With(requireAdmin).Get("/tenant/children", h.HandleChildLinks)
	r.With(requireAdmin, auth.RefuseImpersonated).Post("/tenant/children/{id}/confirm", h.HandleConfirmChildLink)
	r.With(requireAdmin, auth.RefuseImpersonated).Delete("/tenant/children/{id}", h.HandleRemoveChildLink)
	// What this organisation says it does, in public. Beside the legal
	// profile because it is the same kind of statement, and behind the
	// same guard: publishing is a promise made in the organisation's
	// name.
	r.Get("/tenant/services", h.HandlePublishedServices)
	r.With(requireAdmin).Post("/tenant/services", h.HandlePublishService)
	r.With(requireAdmin).Delete("/tenant/services/{id}", h.HandleWithdrawService)
	// Refreshing those same fields from the register that holds them.
	// Behind the same guard as the edit, because it is one: what comes
	// back overwrites the organisation's legal identity.
	r.With(requireAdmin).
		Post("/tenant/profile/sync-core", h.HandleSyncTenantProfileFromCore)
}
