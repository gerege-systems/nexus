/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package app

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoclients"
	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoprovider"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// AuthMiddleware is "who is making this request, and for which workspace".
//
// Exported for one caller: internal/server, which mounts internal/workspace/person
// behind it. A port rather than an import in the other direction — person asks a
// question and gets an answer, and does not gain the ability to run this plane's
// queries. The same shape a module's RegisterRoutes takes.
func (s *Service) AuthMiddleware() func(http.Handler) http.Handler { return s.authn.Middleware }

// Connector is the authorization server an AI assistant's token is checked
// against (ssoprovider/connector.go), for the person's MCP endpoint.
func (s *Service) Connector() *ssoprovider.SSOProvider { return s.ssoProvider }

// Routes mounts this plane's HTTP surface on the router the seam gives it.
//
// The global middleware, /health, /ready and /metrics are not here: they belong
// to the process rather than to either plane, and the console is mounted beside
// this by the same seam. See pkg/host.
func (s *Service) Routes(r chi.Router) {
	// «Үйлчилгээ» › «Гарын үсэг»: a PDF signed with e-ID (PIN2), the platform's own (once-only — a
	// distribution's documents module may mount the same rails).
	if s.esignRails != nil {
		s.esignRails.Mount(r, s.authn.Middleware)
	}
	// Each subpackage says which paths it serves; this says where they are
	// mounted, in which group, and with which budget in front of them. The
	// split is what keeps two features from editing the same three hundred
	// lines: a new route is a line in its own package, and this file changes
	// only when the plane's shape does.
	//
	// The budgets are built here because they are shared across packages — the
	// sign-in bucket is spent by recovery links and the
	// password change as well as by /auth/login — and a budget built twice is
	// two budgets. SharedRateLimitMiddleware holds no state of its own, so one
	// value per bucket is the same guard the per-route calls used to build.
	//
	// Nothing routes by declaration order — the patterns are distinct — so the
	// calls are grouped by package rather than interleaved as the lines were.
	// What does matter is which group a route is in and the order of the
	// middleware in front of it, and internal/server/app/testdata/route_chains.txt
	// is what says both are unchanged.

	// The back-channel endpoints check a client secret for anyone who asks, so
	// they are budgeted — per replica and, with Redis, per deployment. Not with
	// the sign-in budget: see ssoprovider/ratelimit.go for why.
	tokenLimit := security.SharedRateLimitMiddleware(ssoprovider.NewTokenEndpointLimiter(),
		security.NewSharedLimiter(s.bus.Client(), "oauth2-token", ssoprovider.TokenEndpointRatePerMinute, time.Minute))
	introspectLimit := security.SharedRateLimitMiddleware(ssoprovider.NewIntrospectionLimiter(),
		security.NewSharedLimiter(s.bus.Client(), "oauth2-introspect", ssoprovider.IntrospectionRatePerMinute, time.Minute))
	registerLimit := security.SharedRateLimitMiddleware(ssoprovider.NewRegistrationLimiter(),
		security.NewSharedLimiter(s.bus.Client(), "oauth2-register", ssoprovider.RegistrationRatePerMinute, time.Minute))
	s.ssoProvider.ProtocolRoutes(r, tokenLimit, introspectLimit, registerLimit)

	login := security.SharedRateLimitMiddleware(s.loginLimiter, s.sharedLogin)
	poll := security.SharedRateLimitMiddleware(s.pollLimiter, s.sharedPoll)
	verify := security.SharedRateLimitMiddleware(s.verifyLimiter, s.sharedVerify)
	eidStart := security.SharedRateLimitMiddleware(s.eidStartLimiter, s.sharedEIDStart)
	eidQR := security.SharedRateLimitMiddleware(s.eidQRLimiter, s.sharedEIDQR)
	eidRecord := security.SharedRateLimitMiddleware(s.eidRecordLimiter, s.sharedEIDRecord)

	// Platform API
	r.Route("/api/v1", func(api chi.Router) {
		s.access.RecoveryRoutes(api, login)
		s.identity.SignInRoutes(api, login, poll, eidStart, eidQR)
		s.authn.PublicRoutes(api)
		s.ssoProvider.PublicRoutes(api)
		s.integrations.PublicRoutes(api)
		s.appinstall.PublicRoutes(api)
		// The users' Grafana's questions, by the signed-in person's own token (internal/workspace/monitor).
		s.monitor.GrafanaRoutes(api)

		// Protected endpoints
		api.Group(func(pr chi.Router) {
			pr.Use(s.authn.Middleware)

			s.authn.Routes(pr)
			s.profile.Routes(pr, login, eidRecord, s.authn.RequireAdmin)
			s.monitor.Routes(pr)
			s.identity.Routes(pr, poll)
			s.appinstall.Routes(pr)
			s.pushTokens.Routes(pr)
			s.pushTokens.WebPushRoutes(pr)
			s.ssoProvider.Routes(pr)
			// The developer site's surface (/dev): the platform's own, not an
			// App Store app — see internal/workspace/ssoclients.
			ssoclients.New(ssoprovider.AsClientRegistry(s.ssoProvider)).Routes(pr, s.authn.RequirePermissionOrOwnHome)
			s.access.Routes(pr)
			s.messages.Routes(pr)
			s.partners.Routes(pr)
			s.offerings.Routes(pr, s.authn.RequireAdmin)
			s.profileDetails.Routes(pr)
			s.emailVerify.Routes(pr, verify)
			s.aiSvc.Routes(pr, s.permissions)
			s.integrations.Routes(pr, s.authn.RequireAdminOrOwnHome)
		})
	})

	// Register compile-time Business App Routes with Tenant & App Gate protection
	s.registerAppModuleRoutes(r)
}

// registerAppModuleRoutes mounts every compile-time business module behind the
// tenant app gate. Billing, Documents and the Developer Portal used to be wired
// straight into the protected group, so their endpoints stayed reachable for
// tenants that had never installed the app.
func (s *Service) registerAppModuleRoutes(r chi.Router) {
	known := map[string]bool{}
	newRoutes(r, known) // what is mounted so far is the platform's own
	for _, module := range nexus.List() {
		gate, personGate := s.appinstall.GateMiddleware(module.ID()), s.appinstall.PersonGateMiddleware(module.ID())
		module.RegisterRoutes(r, gate)
		if pa, ok := module.(nexus.PersonApp); ok {
			pa.RegisterPersonRoutes(r, personGate)
		}
		if ps, ok := module.(nexus.PageServer); ok {
			mountPages(r, "/r/"+pageSlug(module.ID()), gate, ps.RegisterPages)
		}
		if ps, ok := module.(nexus.PersonPageServer); ok {
			mountPages(r, "/r/me/"+pageSlug(module.ID()), personGate, ps.RegisterPersonPages)
		}
		warnUndeclaredRoutes(module, newRoutes(r, known))
	}
	s.registerRenamedRouteAliases(r)
}

// mountPages mounts a module's own pages (nexus.PageServer) at prefix. The
// gate closes the whole mount, as the console's MountModules does, and is still
// handed to the module so the contract matches RegisterRoutes.
func mountPages(r chi.Router, prefix string, gate func(http.Handler) http.Handler, register func(chi.Router, func(http.Handler) http.Handler)) {
	r.Route(prefix, func(pr chi.Router) {
		pr.Use(gate)
		register(pr, gate)
	})
}

// pageSlug is nexus.AppSlug, refused for the two slugs the person and console
// trees are mounted under: an app called "me" would sit on top of every
// person page. A startup failure, because the alternative is a page that
// quietly belongs to somebody else.
func pageSlug(appID string) string {
	slug := nexus.AppSlug(appID)
	if slug == "me" || slug == "cp" || slug == "" {
		panic("nexus: app " + appID + " serves pages under the reserved slug /r/" + slug + "/; give it another id")
	}
	return slug
}

// registerRenamedRouteAliases keeps the pre-rename URLs answering for one
// release.
//
// /api/v1/core was the organisation app before it was called that, and the tree
// under it has since been split in two: the legal profile and a person's
// preferences became platform routes, and departments and people stayed with
// the app — which has since left this repository, so only the platform half is
// still redirected. A redirect rather than a second mount, because a duplicated
// route table would mean duplicating the middleware decision as well, and
// getting that wrong here is how a deprecated path quietly becomes the one
// without the permission check.
//
// 308 and not 302: the method and body survive it, so a PUT stays a PUT.
//
// This is registered on the root router rather than inside the /api/v1 group
// because the app modules mount there too, and a subrouter mounted at
// /api/v1/core has to be the one thing chi routes that prefix to.
//
// DEPRECATED: remove in vNEXT, together with the redirects themselves.
func (s *Service) registerRenamedRouteAliases(r chi.Router) {
	r.Route("/api/v1/core", func(cr chi.Router) {
		// Authenticated even though the body is only a Location header. A
		// redirect that answers a stranger tells them which paths this
		// deployment serves, and it would be the one route on the platform that
		// replies to no session at all.
		cr.Use(s.authn.Middleware)
		cr.Handle("/organisation", movedTo("/api/v1/tenant/profile"))
		cr.Handle("/me/preferences", movedTo("/api/v1/profile/preferences"))
		// /departments and /people were redirected under /api/v1/organisation
		// until 2026-08-23, when the app that served that prefix left for
		// client-gerege-nexus. A redirect outliving its target is worse than no
		// redirect: 308 preserves the method and the body, so a PUT followed
		// the Location header into a 404 and lost the write, and the client was
		// told to cache the dead address permanently. A distribution that
		// carries the app can re-register the pair beside its own routes.
	})
}

// movedTo redirects one exact path to another, query string included.
func movedTo(target string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, withQuery(target, r), http.StatusPermanentRedirect)
	}
}

func withQuery(path string, r *http.Request) string {
	if r.URL.RawQuery == "" {
		return path
	}
	return path + "?" + r.URL.RawQuery
}
