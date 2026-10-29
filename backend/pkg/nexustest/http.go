/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package nexustest

import (
	"net/http"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// Handler mounts a module's routes the way the platform does
// (internal/workspace/app/routes.go) and serves them as caller:
//
//	m := mymodule.New(nexus.NewPlatform(nexustest.DB(tx), nexustest.Permissions(tx)))
//	h := nexustest.Handler(t, tx, m, nexus.UserClaims{UserID: alice, WorkspaceID: ws})
//	rec := httptest.NewRecorder()
//	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/myapp/things", nil))
//
// RegisterRoutes gets a workspace gate and, for a nexus.PersonApp,
// RegisterPersonRoutes gets a person gate. What each does is what the
// platform's does once a session has been resolved to caller:
//
//   - the workspace gate answers 401 without a user or a workspace, applies
//     the module's RoutePermissionPrefix (`.read` for GET and HEAD, `.manage`
//     otherwise) through Permissions(tx) — an IsAdmin caller passes, as an
//     organisation's administrator does — and binds tx with AsTenant;
//   - the person gate answers 401 without a user, strips the workspace and the
//     administrator role from the claims, marks the request person-scoped and
//     binds tx with AsPerson.
//
// Every request starts bound with AsPlatform, which is what a route the module
// registered without a gate runs as in production.
//
// Not reproduced, because a test of a module is a test of a tenant that has it:
// the installation check, the kill switch, the session lookup and CSRF. The
// module is not nexus.Register'ed either.
func Handler(t testing.TB, tx pgx.Tx, m nexus.Module, caller nexus.UserClaims) http.Handler {
	t.Helper()
	perms := Permissions(tx)
	prefix := nexus.RoutePermissionPrefixOf(m)

	// A failed binding answers 500 and fails the test rather than serving the
	// request under whatever the transaction was bound to before. t.Errorf,
	// not t.Fatalf: this may run on an httptest.Server's goroutine.
	fail := func(w http.ResponseWriter, err error) {
		t.Errorf("nexustest: bind the request: %v", err)
		nexus.Error(w, http.StatusInternalServerError, "nexustest: could not bind the transaction")
	}

	workspaceGate := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if caller.UserID == "" || caller.WorkspaceID == "" {
				nexus.Error(w, http.StatusUnauthorized, "unauthorized")
				return
			}
			if err := bind(r.Context(), tx, tenantRole, caller.WorkspaceID, caller.AllowedWorkspaceIDs, caller.UserID); err != nil {
				fail(w, err)
				return
			}
			ctx := nexus.WithUser(nexus.WithWorkspaceID(r.Context(), caller.WorkspaceID), caller)
			// A session, as the platform's middleware leaves one, so a step-up
			// route asks the FreshSignIn fake rather than refusing outright.
			ctx = nexus.WithSessionToken(ctx, sessionToken)
			r = r.WithContext(nexus.WithAllowedWorkspaces(ctx, caller.AllowedWorkspaceIDs))
			if prefix != "" {
				code := prefix + ".manage"
				if r.Method == http.MethodGet || r.Method == http.MethodHead {
					code = prefix + ".read"
				}
				nexus.RequirePermission(perms, code)(next).ServeHTTP(w, r)
				return
			}
			next.ServeHTTP(w, r)
		})
	}

	personGate := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if caller.UserID == "" {
				nexus.Error(w, http.StatusUnauthorized, "unauthorized")
				return
			}
			if err := bind(r.Context(), tx, tenantRole, "", nil, caller.UserID); err != nil {
				fail(w, err)
				return
			}
			claims := caller
			claims.WorkspaceID, claims.AllowedWorkspaceIDs, claims.IsAdmin = "", nil, false
			ctx := nexus.WithPersonScope(nexus.WithUser(nexus.WithoutWorkspace(r.Context()), claims))
			next.ServeHTTP(w, r.WithContext(nexus.WithSessionToken(ctx, sessionToken)))
		})
	}

	r := chi.NewRouter()
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if err := bindPlatform(r.Context(), tx); err != nil {
				fail(w, err)
				return
			}
			next.ServeHTTP(w, r)
		})
	})
	m.RegisterRoutes(r, workspaceGate)
	if pa, ok := m.(nexus.PersonApp); ok {
		pa.RegisterPersonRoutes(r, personGate)
	}
	return r
}

// sessionToken stands for the caller's session in Handler's requests; only
// nexus.FreshSignIn looks at it, and only to see that there is one.
//
// #nosec G101 -- a placeholder no checker verifies, not a credential.
const sessionToken = "nexustest-session"
