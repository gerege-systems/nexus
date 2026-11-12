package appinstall

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/cache/memo"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
)

type stubTokens struct{}

func (stubTokens) MintPackageToken(_ context.Context, c auth.UserClaims, appID string) (string, error) {
	return "signed-for-" + appID + "-" + c.UserID, nil
}

// The proxy forwards to a running package only for somebody who has it, keeps
// the session here, and attaches the token to API calls alone.
func TestThePackageProxyForwardsWithoutTheSession(t *testing.T) {
	pool := historyPool(t)
	ctx := context.Background()
	tenantID, userID, appID, _ := installedApp(t, pool)
	slug := "pkg-" + appID[len(appID)-8:]

	container := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.SetCookie(w, &http.Cookie{Name: "session", Value: "planted"})
		if strings.HasSuffix(r.URL.Path, ".html") {
			w.Header().Set("Service-Worker-Allowed", "/")
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = w.Write([]byte("<!doctype html><p>a page</p>"))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{
			"path": r.URL.Path, "query": r.URL.RawQuery,
			"cookie": r.Header.Get("Cookie"), "auth": r.Header.Get("Authorization"),
		})
	}))
	defer container.Close()

	ai := NewAppInstaller(pool, nil, "1.0.0")
	app := packageApp(appID, slug, "1.0.0")
	app.Manifest.Package.Public = []string{"/api/v1/verify/", "/page.html"}
	ai.SetCatalog([]catalog.CatalogApp{app})
	h := &Handlers{db: guarded(t), installer: ai, packageTokens: stubTokens{}, appGate: memo.New[bool](time.Minute)}
	router := chi.NewRouter()
	router.HandleFunc("/apps/{slug}/*", h.HandlePackage)
	router.Get("/apps/{slug}/public/*", h.HandlePackagePublic)

	call := func(path, user, tenant string) (int, map[string]string) {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		req.Header.Set("Cookie", "session=secret")
		req.Header.Set("Authorization", "Bearer forged")
		req = req.WithContext(inTenant(tenant, user))
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		var body map[string]string
		_ = json.Unmarshal(rec.Body.Bytes(), &body)
		return rec.Code, body
	}

	if code, _ := call("/apps/"+slug+"/api/x", userID, tenantID); code != http.StatusServiceUnavailable {
		t.Fatalf("a package that is not running yet answered %d, want 503", code)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO operator.packages (app_id, slug, desired_version, desired_manifest, status, endpoint)
		VALUES ($1, $2, '1.0.0', '{}', 'RUNNING', $3)`, appID, slug, container.URL); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(ctx, `DELETE FROM operator.packages WHERE app_id = $1`, appID) })

	code, got := call("/apps/"+slug+"/api/contracts?page=2", userID, tenantID)
	if code != http.StatusOK || got["path"] != "/api/contracts" || got["query"] != "page=2" {
		t.Fatalf("api call: %d %v", code, got)
	}
	if got["cookie"] != "" {
		t.Error("the session cookie reached the package")
	}
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/apps/"+slug+"/api/x", nil)
	router.ServeHTTP(rec, req.WithContext(inTenant(tenantID, userID)))
	if rec.Header().Get("Set-Cookie") != "" {
		t.Error("a package set a cookie on the platform's origin")
	}
	if got["auth"] != "Bearer signed-for-"+appID+"-"+userID {
		t.Errorf("the package got %q, not the token signed for it", got["auth"])
	}

	_, got = call("/apps/"+slug+"/ui/entry.js", userID, tenantID)
	if got["path"] != "/ui/entry.js" || got["auth"] != "" {
		t.Errorf("a screen request: %v", got)
	}

	req = httptest.NewRequest(http.MethodGet, "/apps/"+slug+"/public/api/v1/verify/X1", nil)
	req.Header.Set("Cookie", "session=secret")
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	var public map[string]string
	_ = json.Unmarshal(rec.Body.Bytes(), &public)
	if rec.Code != http.StatusOK || public["path"] != "/public/api/v1/verify/X1" || public["cookie"] != "" || public["auth"] != "" {
		t.Errorf("an anonymous public read: %d %v", rec.Code, public)
	}

	anonymous := func(path string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
		return rec
	}
	page := anonymous("/apps/" + slug + "/public/page.html")
	if page.Code != http.StatusOK || !slices.Contains(page.Header().Values("Content-Security-Policy"), packageDocumentCSP) {
		t.Errorf("a package's public page: %d, policies %q; want it sandboxed", page.Code, page.Header().Values("Content-Security-Policy"))
	}
	if page.Header().Get("Service-Worker-Allowed") != "" {
		t.Error("a package widened where a service worker of the platform's origin reaches")
	}
	for why, path := range map[string]string{
		"a path the manifest does not declare public": "/apps/" + slug + "/public/admin",
		"a path that climbs out of a declared one":    "/apps/" + slug + "/public/api/v1/verify/../../admin",
		"an empty segment":                            "/apps/" + slug + "/public/api/v1/verify//x",
	} {
		if rec := anonymous(path); rec.Code != http.StatusNotFound {
			t.Errorf("%s answered %d, want 404", why, rec.Code)
		}
	}
	if _, err := pool.Exec(ctx, `UPDATE operator.packages SET wanted = FALSE WHERE app_id = $1`, appID); err != nil {
		t.Fatal(err)
	}
	if rec := anonymous("/apps/" + slug + "/public/api/v1/verify/X1"); rec.Code != http.StatusNotFound {
		t.Errorf("a package nobody here has installed answered a stranger with %d, want 404", rec.Code)
	}
	if _, err := pool.Exec(ctx, `UPDATE operator.packages SET wanted = TRUE WHERE app_id = $1`, appID); err != nil {
		t.Fatal(err)
	}

	for why, path := range map[string]string{
		"a path outside api/ and ui/": "/apps/" + slug + "/healthz",
		"an unknown slug":             "/apps/nobody-has-this/api/x",
	} {
		if code, _ := call(path, userID, tenantID); code != http.StatusNotFound {
			t.Errorf("%s answered %d, want 404", why, code)
		}
	}
	other, _, _, _ := installedApp(t, pool)
	if code, _ := call("/apps/"+slug+"/api/x", userID, other); code != http.StatusNotFound {
		t.Errorf("an organisation without the app answered %d, want 404", code)
	}
}

// Which responses open as a page, and which paths reach the package as written.
func TestAPackageDocumentIsSandboxedAndItsPathsAreClean(t *testing.T) {
	for contentType, document := range map[string]bool{
		"text/html; charset=utf-8": true,
		"image/svg+xml":            true,
		"application/atom+xml":     true,
		"":                         true,
		"application/json":         false,
		"text/javascript":          false,
		"application/pdf":          false,
		"image/png":                false,
	} {
		if got := isDocument(contentType); got != document {
			t.Errorf("isDocument(%q) = %v, want %v", contentType, got, document)
		}
	}
	for path, clean := range map[string]bool{
		"/":             true,
		"/verify/":      true,
		"/verify/X1":    true,
		"/verify/../ui": false,
		"/verify/./X1":  false,
		"/verify//X1":   false,
		`/verify\..\ui`: false,
	} {
		if got := cleanPath(path); got != clean {
			t.Errorf("cleanPath(%q) = %v, want %v", path, got, clean)
		}
	}
}
