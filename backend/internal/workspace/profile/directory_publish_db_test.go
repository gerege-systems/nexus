package profile

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// Publishing a code that is already published renames it. Under the tenant
// role that is ON CONFLICT DO UPDATE, which needs UPDATE on the table — 00090
// granted none, so every re-publish was a 500. Publish and withdraw leave an
// audit row each.
func TestRepublishingRenamesAndIsAudited(t *testing.T) {
	f := newDirectoryFixture(t)
	audit.UseDatabase(f.plain)
	t.Cleanup(func() { audit.UseDatabase(nil) })
	h := New(f.guarded, nil, nil)
	router := chi.NewRouter()
	router.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ctx := nexus.WithWorkspaceID(
				nexus.WithUser(r.Context(), nexus.UserClaims{UserID: f.admin, WorkspaceID: f.orgA, IsAdmin: true}), f.orgA)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	})
	router.Post("/api/v1/tenant/services", h.HandlePublishService)
	router.Delete("/api/v1/tenant/services/{id}", h.HandleWithdrawService)
	call := func(method, target, body string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(method, target, strings.NewReader(body)))
		return rec
	}
	code := "D-REPUB-" + f.orgA[:8]

	for _, title := range []string{"Анх", "Дахин"} {
		if rec := call(http.MethodPost, "/api/v1/tenant/services", `{"code":"`+code+`","title":"`+title+`"}`); rec.Code != http.StatusOK {
			t.Fatalf("publishing %q answered %d: %s", title, rec.Code, rec.Body)
		}
	}
	var id, title string
	if err := f.plain.QueryRow(context.Background(),
		`SELECT id::text, title FROM registry.service_directory WHERE tenant_id = $1::uuid AND code = $2`,
		f.orgA, code).Scan(&id, &title); err != nil {
		t.Fatal(err)
	}
	if title != "Дахин" {
		t.Errorf("the re-publish left the title %q", title)
	}
	if rec := call(http.MethodPost, "/api/v1/tenant/services", `{"code":"","title":"x"}`); rec.Code != http.StatusBadRequest {
		t.Errorf("a malformed code answered %d", rec.Code)
	}
	if rec := call(http.MethodDelete, "/api/v1/tenant/services/"+id, ""); rec.Code != http.StatusOK {
		t.Fatalf("withdraw answered %d", rec.Code)
	}
	for _, action := range []string{"service.published", "service.withdrawn"} {
		var n int
		if err := f.plain.QueryRow(context.Background(),
			`SELECT count(*) FROM workspace.audit_events WHERE tenant_id = $1::uuid AND action = $2`, f.orgA, action).Scan(&n); err != nil {
			t.Fatal(err)
		}
		if n == 0 {
			t.Errorf("no %s audit row", action)
		}
	}
}
