/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// HandlePersonAppHistory must answer the same 404 the write paths
// (install/enable/upgrade/...) give for a slug with no person surface -
// unknown to the catalogue, or catalogued but workspace/console-only -
// rather than resolving the app by slug alone and rendering an empty
// history for it.
func TestHandlePersonAppHistoryRequiresThePersonSurface(t *testing.T) {
	orgOnlyApp := catalog.CatalogApp{
		ID: "io.test.orgonly.history", Slug: "org-only-history", Version: "1.0.0",
		Manifest: catalog.Manifest{
			ID: "io.test.orgonly.history", Name: "Org Only", Version: "1.0.0", Type: catalog.TypeExternal,
			Surfaces: []string{catalog.SurfaceWorkspace},
		},
	}

	h := New(Deps{Installer: NewAppInstaller(nil, []catalog.CatalogApp{orgOnlyApp}, "1.0.0")})

	router := chi.NewRouter()
	router.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ctx := nexus.WithUser(r.Context(), nexus.UserClaims{UserID: "11111111-1111-1111-1111-111111111111"})
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	})
	router.Get("/person/apps/{slug}/history", h.HandlePersonAppHistory)

	for _, tc := range []struct {
		slug       string
		wantStatus int
	}{
		{"org-only-history", http.StatusNotFound},
		{"no-such-app", http.StatusNotFound},
	} {
		req := httptest.NewRequest(http.MethodGet, "/person/apps/"+tc.slug+"/history", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != tc.wantStatus {
			t.Errorf("%s: got status %d, want %d", tc.slug, rec.Code, tc.wantStatus)
		}
	}
}
