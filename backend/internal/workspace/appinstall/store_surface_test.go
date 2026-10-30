package appinstall

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/go-chi/chi/v5"
)

// The organisation's store is not the personal store: a person-only app has
// no screens under /apps, the same way a console-only app never offered
// itself there. Three shapes exercise the rule empty=workspace is built on -
// declared workspace, declared nothing, and declared person only.
func TestOrgStoreAppsFiltersToWorkspaceSurface(t *testing.T) {
	workspaceApp := catalog.CatalogApp{ID: "io.test.org.tool", Manifest: catalog.Manifest{
		Surfaces: []string{catalog.SurfaceWorkspace},
	}}
	defaultSurfaceApp := catalog.CatalogApp{ID: "io.test.org.default"}
	personOnlyApp := catalog.CatalogApp{ID: "io.test.person.only", Manifest: catalog.Manifest{
		Surfaces: []string{catalog.SurfacePerson},
	}}

	got := orgStoreApps([]catalog.CatalogApp{workspaceApp, defaultSurfaceApp, personOnlyApp})

	if len(got) != 2 {
		t.Fatalf("expected 2 apps to survive the filter, got %d: %+v", len(got), got)
	}
	for _, app := range got {
		if app.ID == personOnlyApp.ID {
			t.Errorf("a person-only app must not be offered by the organisation's store")
		}
	}
}

// The single-app detail screen is the org store's too - a direct link to a
// person-only app's slug must 404 the same way a link to an app this binary
// cannot run does, rather than rendering a detail page for an app the
// organisation store never lists.
func TestHandleGetStoreAppExcludesAPersonOnlySurfaceApp(t *testing.T) {
	orgApp := catalog.CatalogApp{
		ID: "io.test.org.tool", Slug: "org-tool", Version: "1.0.0",
		Manifest: catalog.Manifest{
			ID: "io.test.org.tool", Name: "Org Tool", Version: "1.0.0", Type: catalog.TypeExternal,
		},
	}
	personApp := catalog.CatalogApp{
		ID: "io.test.person.only", Slug: "person-only", Version: "1.0.0",
		Manifest: catalog.Manifest{
			ID: "io.test.person.only", Name: "Person Only", Version: "1.0.0", Type: catalog.TypeExternal,
			Surfaces: []string{catalog.SurfacePerson},
		},
	}

	h := New(Deps{Installer: NewAppInstaller(nil, []catalog.CatalogApp{orgApp, personApp}, "1.0.0")})
	// A default app ships with the deployment, so it is in the local store
	// without the database being asked (local.go).
	previous := DefaultApps
	DefaultApps = []string{orgApp.ID}
	t.Cleanup(func() { DefaultApps = previous })

	router := chi.NewRouter()
	router.Get("/store/apps/{slug}", h.HandleGetStoreApp)

	for _, tc := range []struct {
		slug       string
		wantStatus int
	}{
		{"org-tool", http.StatusOK},
		{"person-only", http.StatusNotFound},
	} {
		req := httptest.NewRequest(http.MethodGet, "/store/apps/"+tc.slug, nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != tc.wantStatus {
			t.Errorf("%s: got status %d, want %d", tc.slug, rec.Code, tc.wantStatus)
		}
	}
}

// Installing is refused by the same rule as showing: a person-only app is not
// installed into an organisation by posting its slug, whatever the store
// lists. Refused before the database is asked, which is why the nil pool here
// is a check.
func TestAPersonOnlyAppIsNotInstalledIntoAnOrganisation(t *testing.T) {
	personApp := catalog.CatalogApp{
		ID: "io.test.person.only", Slug: "person-only", Version: "1.0.0",
		Manifest: catalog.Manifest{
			ID: "io.test.person.only", Name: "Person Only", Version: "1.0.0", Type: catalog.TypeExternal,
			Surfaces: []string{catalog.SurfacePerson},
		},
	}
	h := New(Deps{Installer: NewAppInstaller(nil, []catalog.CatalogApp{personApp}, "1.0.0")})
	router := chi.NewRouter()
	router.Post("/store/apps/{slug}/install", h.HandleInstallApp)

	req := httptest.NewRequest(http.MethodPost, "/store/apps/person-only/install", nil)
	req = req.WithContext(auth.WithUserContext(req.Context(), auth.UserClaims{UserID: "u", WorkspaceID: "t"}))
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Errorf("a person-only app was installed into an organisation: %d", rec.Code)
	}
}
