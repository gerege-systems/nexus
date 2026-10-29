package host

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/files"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/signing"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// The raise is for the signing rail's uploads and nothing else: the sign-in
// routes in particular are unauthenticated and keep the default.
func TestRequestBodyLimit(t *testing.T) {
	for _, tc := range []struct {
		method, path string
		want         int64
	}{
		{http.MethodPost, "/api/v1/esign/documents/upload", signing.MaxUploadBody},
		{http.MethodPost, "/api/v1/esign/sign/init", signing.MaxUploadBody},
		{http.MethodPost, "/api/v1/esign/documents/abc/sign", signing.MaxUploadBody},
		{http.MethodPut, "/api/v1/esign/documents", httpx.DefaultMaxBody},
		{http.MethodPost, "/api/v1/esign", httpx.DefaultMaxBody},
		{http.MethodPost, "/api/v1/auth/login", httpx.DefaultMaxBody},
		{http.MethodPost, "/oauth2/token", httpx.DefaultMaxBody},
		{http.MethodPost, "/api/platform/v1/auth/login", httpx.DefaultMaxBody},
	} {
		if got := requestBodyLimit(httptest.NewRequest(tc.method, tc.path, nil)); got != tc.want {
			t.Errorf("%s %s: limit %d, want %d", tc.method, tc.path, got, tc.want)
		}
	}
	if signing.MaxUploadBody <= httpx.DefaultMaxBody {
		t.Fatalf("the signing upload cap %d is not above the default %d, so the raise does nothing", signing.MaxUploadBody, httpx.DefaultMaxBody)
	}
}

type uploadProbe struct{}

func (uploadProbe) ID() string                                                 { return "test.body-limit-upload" }
func (uploadProbe) Name() string                                               { return "Upload probe" }
func (uploadProbe) Version() string                                            { return "1.0.0" }
func (uploadProbe) Dependencies() []nexus.Dependency                           { return nil }
func (uploadProbe) Permissions() []nexus.PermissionDefinition                  { return nil }
func (uploadProbe) Menus() []nexus.MenuDefinition                              { return nil }
func (uploadProbe) RegisterRoutes(chi.Router, func(http.Handler) http.Handler) {}
func (uploadProbe) UploadPrefix() string                                       { return "/api/v1/upload-probe/" }

// A module that takes files takes them on its console API too, and on nobody
// else's.
func TestRequestBodyLimitForAModulesUploads(t *testing.T) {
	nexus.Register(uploadProbe{})
	raised := files.MaxBytes() + httpx.DefaultMaxBody
	for _, tc := range []struct {
		method, path string
		want         int64
	}{
		{http.MethodPost, "/api/v1/upload-probe/files", raised},
		{http.MethodPost, "/api/platform/v1/apps/test.body-limit-upload/ocr", raised},
		{http.MethodPost, "/api/platform/v1/apps/test.body-limit-upload-other/ocr", httpx.DefaultMaxBody},
		{http.MethodPost, "/api/platform/v1/apps/some.other/ocr", httpx.DefaultMaxBody},
		{http.MethodGet, "/api/platform/v1/apps/test.body-limit-upload/ocr", httpx.DefaultMaxBody},
	} {
		if got := requestBodyLimit(httptest.NewRequest(tc.method, tc.path, nil)); got != tc.want {
			t.Errorf("%s %s: limit %d, want %d", tc.method, tc.path, got, tc.want)
		}
	}
}
