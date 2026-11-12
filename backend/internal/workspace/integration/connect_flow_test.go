package integration

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/netguard"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// A connect is finished only by the browser that began it. A callback without
// the flow cookie, or with another connect's, is answered with the failure page
// and leaves the state unredeemed — the browser that began it still finishes.
func TestTheConnectCallbackIsBoundToTheBrowserThatBeganIt(t *testing.T) {
	t.Setenv(encryptionKeyEnv, "connect-flow-test-key")
	t.Setenv(netguard.AllowPrivateEnv, "true")
	t.Setenv("GOOGLE_OAUTH_CLIENT_ID", "client-id")
	t.Setenv("GOOGLE_OAUTH_CLIENT_SECRET", "client-secret")
	t.Setenv("PUBLIC_ORIGIN", "https://nexus.example")
	resetKeyForTest()

	var calls atomic.Int32
	server := tokenEndpoint(t, &calls)
	withTokenEndpoint(t, ProviderGoogleDrive, server.URL)

	pool := testPool(t)
	m := NewManager(pool)
	h := NewHandler(m)
	ctx := context.Background()
	tenantID := newTenant(t, pool)
	userID := newUser(t, pool, tenantID)
	created, err := m.Create(ctx, tenantID, SaveRequest{Provider: ProviderGoogleDrive, Name: "Archive"})
	if err != nil {
		t.Fatalf("create: %v", err)
	}

	// The connect, as the settings screen makes it.
	req := httptest.NewRequest(http.MethodPost, "/", nil)
	rc := chi.NewRouteContext()
	rc.URLParams.Add("id", created.ID)
	c := context.WithValue(req.Context(), chi.RouteCtxKey, rc)
	c = nexus.WithWorkspaceID(c, tenantID)
	c = nexus.WithUser(c, nexus.UserClaims{UserID: userID, WorkspaceID: tenantID, IsAdmin: true})
	rec := httptest.NewRecorder()
	h.HandleConnect(rec, req.WithContext(c))
	if rec.Code != http.StatusOK {
		t.Fatalf("connect answered %d %s", rec.Code, rec.Body.String())
	}
	var answer struct {
		AuthorizationURL string `json:"authorization_url"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &answer); err != nil {
		t.Fatalf("connect body: %v", err)
	}
	state := stateFromAuthURL(t, answer.AuthorizationURL)
	var flow *http.Cookie
	for _, cookie := range rec.Result().Cookies() {
		if cookie.Name == connectFlowCookie {
			flow = cookie
		}
	}
	if flow == nil {
		t.Fatal("the connect set no flow cookie")
	}
	if !flow.HttpOnly || flow.SameSite != http.SameSiteLaxMode || flow.Path != connectFlowPath || flow.MaxAge <= 0 {
		t.Fatalf("flow cookie is HttpOnly=%v SameSite=%v Path=%q MaxAge=%d", flow.HttpOnly, flow.SameSite, flow.Path, flow.MaxAge)
	}
	if flow.Value != state {
		t.Fatal("the flow cookie does not carry this connect's state")
	}

	callback := func(cookie *http.Cookie) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet,
			"/?state="+url.QueryEscape(state)+"&code=the-authorization-code", nil)
		if cookie != nil {
			req.AddCookie(cookie)
		}
		rec := httptest.NewRecorder()
		h.HandleOAuthCallback(rec, req)
		return rec
	}
	stateLeft := func() bool {
		t.Helper()
		var left bool
		if err := pool.QueryRow(ctx,
			`SELECT EXISTS (SELECT 1 FROM workspace.integration_oauth_states WHERE state = $1)`, state).Scan(&left); err != nil {
			t.Fatal(err)
		}
		return left
	}
	refused := func(name string, rec *httptest.ResponseRecorder) {
		t.Helper()
		location := rec.Header().Get("Location")
		if rec.Code != http.StatusFound || !strings.Contains(location, "connected=0") {
			t.Fatalf("%s: %d %q, want the failure page", name, rec.Code, location)
		}
		if !stateLeft() {
			t.Fatalf("%s: the refused callback redeemed the state", name)
		}
	}

	refused("no flow cookie", callback(nil))
	refused("another connect's cookie", callback(&http.Cookie{Name: connectFlowCookie, Value: strings.Repeat("0", len(state))}))
	if got := calls.Load(); got != 0 {
		t.Fatalf("a refused callback spent the code at the provider (%d token requests)", got)
	}

	rec = callback(&http.Cookie{Name: connectFlowCookie, Value: flow.Value})
	if location := rec.Header().Get("Location"); rec.Code != http.StatusFound || !strings.Contains(location, "connected=1") {
		t.Fatalf("the browser that began it: %d %q, want connected=1", rec.Code, location)
	}
	if stateLeft() {
		t.Fatal("the state outlived the connect it finished")
	}
}
