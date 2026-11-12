/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/gerege-systems/nexus/backend/internal/platform/flags"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/access"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

func (h *Handlers) GateMiddleware(appID string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		// GateHandler changes nothing about the answer: it is how a module's
		// route behind this gate is told from one beside it (nexus.RouteAccessOf).
		return nexus.GateHandler(nexus.GateWorkspace, h.authn.Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			tenantID, ok := nexus.RequireWorkspace(w, r)
			if !ok {
				return
			}

			// Whether a tenant has this app — see AppInstalled, which the
			// authorization endpoint asks the same question of on behalf of
			// apps that run outside this binary. A database that cannot answer
			// refuses here rather than admitting: this is the check that keeps
			// one tenant out of another tenant's application.
			// A module's kill switch, before the installation check: an app
			// being switched off platform-wide is an operator's decision
			// during an incident, and it should not depend on what any
			// organisation has installed.
			if flags.Enabled(r.Context(), flags.ModuleKillSwitch(appID)) {
				httpx.JSON(w, http.StatusServiceUnavailable, map[string]string{
					"error": "энэ модулийг түр хугацаанд унтраасан байна",
				})
				return
			}

			enabled, err := h.AppInstalled(r.Context(), tenantID, appID)
			if err != nil {
				slog.Error("could not check the app installation", "error", err,
					"app_id", appID, "tenant_id", tenantID)
			}

			if !enabled {
				httpx.Error(w, http.StatusForbidden, "forbidden: app module "+appID+" is not installed or enabled for this tenant")
				return
			}

			// Which module is serving, for what it records (nexus.AppID).
			r = r.WithContext(nexus.WithAppID(r.Context(), appID))

			// Model-level access rights are additive across all assigned roles,
			// matching Odoo's ir.model.access behaviour. Government workflow has
			// its own action- and unit-aware permission checks.
			if permission := appRequestPermission(appID, r.Method, r.URL.Path); permission != "" {
				access.RequirePermission(h.permissions, permission)(next).ServeHTTP(w, r)
				return
			}
			next.ServeHTTP(w, r)
		})))
	}
}

// PersonGateMiddleware is the gate nexus.PersonApp routes sit behind: a
// signed-in person with the app installed for themselves, and the request
// re-scoped to that person alone — see personGate.
func (h *Handlers) PersonGateMiddleware(appID string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return nexus.GateHandler(nexus.GatePerson, h.authn.Middleware(personGate(appID, h.PersonAppInstalled, next)))
	}
}

// personGate is PersonGateMiddleware after the session middleware has run.
//
// The workspace is stripped even when the session has one. A member of an
// organisation that runs the app reaches their own meter as a citizen, never
// as the organisation: the claims lose the workspace and the admin role held
// in it, and dbguard binds the tenant role with no tenant, where only rows
// keyed on the person are readable. An operator acting as the person may look
// but not act for them — linking, paying and consenting are the person's own.
//
// ponytail: PersonAppInstalled is uncached, one query per request; cache it
// like AppInstalled if a person app's traffic shows up in the database.
func personGate(appID string, installed func(ctx context.Context, userID, appID string) (bool, error), next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		claims, err := nexus.UserFromContext(r.Context())
		if err != nil {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		if flags.Enabled(r.Context(), flags.ModuleKillSwitch(appID)) {
			httpx.JSON(w, http.StatusServiceUnavailable, map[string]string{
				"error": "энэ модулийг түр хугацаанд унтраасан байна",
			})
			return
		}
		if claims.Impersonated && r.Method != http.MethodGet && r.Method != http.MethodHead {
			httpx.Error(w, http.StatusForbidden, auth.ErrImpersonated.Error())
			return
		}
		ok, err := installed(r.Context(), claims.UserID, appID)
		if err != nil {
			slog.Error("could not check the person's app installation", "error", err, "app_id", appID)
		}
		if !ok || err != nil {
			httpx.Error(w, http.StatusForbidden, "forbidden: app module "+appID+" is not installed for you")
			return
		}
		claims.WorkspaceID, claims.AllowedWorkspaceIDs, claims.IsAdmin = "", nil, false
		ctx := nexus.WithPersonScope(nexus.WithUser(nexus.WithoutWorkspace(r.Context()), claims))
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// appRequestPermission asks the module which permission this request needs.
//
// The mapping used to be a literal in this function listing five apps by ID.
// That worked while every module was compiled from this repository and broke
// quietly the moment one was not: an extracted module simply fell out of the
// map, and falling out of the map means no permission is required. See
// nexus.AccessPolicy for why the answer now travels with the module.
func appRequestPermission(appID, method, path string) string {
	mod, found := lookupModule(appID)
	if !found {
		return ""
	}
	prefix := nexus.RoutePermissionPrefixOf(mod)
	if prefix == "" {
		return ""
	}
	if method == http.MethodGet || method == http.MethodHead {
		return prefix + ".read"
	}
	return prefix + ".manage"
}
