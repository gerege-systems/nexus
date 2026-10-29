package signing

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/go-chi/chi/v5"
)

// An operator acting as somebody does not sign in their name: every esign
// route answers 403 before a handler — and before the CA — is reached.
func TestAnImpersonatedSessionCannotReachTheSigningRails(t *testing.T) {
	impersonated := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			claims := auth.UserClaims{UserID: "user-1", WorkspaceID: "tenant-1", Impersonated: true, ImpersonatedBy: "operator-1"}
			next.ServeHTTP(w, r.WithContext(auth.WithUserContext(r.Context(), claims)))
		})
	}
	for _, route := range []struct{ method, path string }{
		{http.MethodPost, "/api/v1/esign/sign/init"},
		{http.MethodPost, "/api/v1/esign/documents/doc-1/sign"},
		{http.MethodPost, "/api/v1/esign/cert/check"},
		{http.MethodGet, "/api/v1/esign/documents"},
	} {
		router := chi.NewRouter()
		(&Rails{}).Mount(router, impersonated)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, httptest.NewRequest(route.method, route.path, nil))
		if w.Code != http.StatusForbidden {
			t.Fatalf("%s %s as an impersonated session answered %d, want 403", route.method, route.path, w.Code)
		}
	}
}
