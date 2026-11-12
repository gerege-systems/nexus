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
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// sessionsByToken stands in for auth.SessionStore: each token is somebody's
// session in one workspace, and any other token is no session at all.
type sessionsByToken map[string]nexus.UserClaims

func (s sessionsByToken) Resolve(_ context.Context, token string) (nexus.UserClaims, error) {
	if claims, ok := s[token]; ok {
		return claims, nil
	}
	return nexus.UserClaims{}, auth.ErrSessionInvalid
}

// A connect is finished only in a session of the person, in the workspace,
// that began it. A callback with no session, a colleague's, or the same
// person's in another workspace is answered with the failure page and leaves
// the state unredeemed. Two connects begun side by side both finish, and a
// connect begun on another host finishes in the person's session on the
// callback's host — the binding is the state row's user and tenant, not a
// cookie set where the connect began.
func TestTheConnectCallbackIsBoundToTheSessionThatBeganIt(t *testing.T) {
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
	ctx := context.Background()
	tenantID := newTenant(t, pool)
	otherTenantID := newTenant(t, pool)
	userID := newUser(t, pool, tenantID)
	colleagueID := newUser(t, pool, tenantID)
	h := NewHandler(m, sessionsByToken{
		"began-it":        {UserID: userID, WorkspaceID: tenantID, IsAdmin: true},
		"callback-host":   {UserID: userID, WorkspaceID: tenantID, IsAdmin: true},
		"colleague":       {UserID: colleagueID, WorkspaceID: tenantID, IsAdmin: true},
		"other-workspace": {UserID: userID, WorkspaceID: otherTenantID, IsAdmin: true},
	})

	connect := func(name string) string {
		t.Helper()
		created, err := m.Create(ctx, tenantID, SaveRequest{Provider: ProviderGoogleDrive, Name: name})
		if err != nil {
			t.Fatalf("create %s: %v", name, err)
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
			t.Fatalf("connect %s answered %d %s", name, rec.Code, rec.Body.String())
		}
		if cookies := rec.Result().Cookies(); len(cookies) != 0 {
			t.Fatalf("connect %s set %d cookies; the binding is the state row", name, len(cookies))
		}
		var answer struct {
			AuthorizationURL string `json:"authorization_url"`
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &answer); err != nil {
			t.Fatalf("connect %s body: %v", name, err)
		}
		return stateFromAuthURL(t, answer.AuthorizationURL)
	}
	callback := func(state, token string) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet,
			"/?state="+url.QueryEscape(state)+"&code=the-authorization-code", nil)
		if token != "" {
			req.AddCookie(&http.Cookie{Name: auth.SessionCookieName, Value: token})
		}
		rec := httptest.NewRecorder()
		h.HandleOAuthCallback(rec, req)
		return rec
	}
	stateLeft := func(state string) bool {
		t.Helper()
		var left bool
		if err := pool.QueryRow(ctx,
			`SELECT EXISTS (SELECT 1 FROM workspace.integration_oauth_states WHERE state = $1)`, state).Scan(&left); err != nil {
			t.Fatal(err)
		}
		return left
	}
	connected := func(name string, state string, rec *httptest.ResponseRecorder) {
		t.Helper()
		if location := rec.Header().Get("Location"); rec.Code != http.StatusFound || !strings.Contains(location, "connected=1") {
			t.Fatalf("%s: %d %q, want connected=1", name, rec.Code, location)
		}
		if stateLeft(state) {
			t.Fatalf("%s: the state outlived the connect it finished", name)
		}
	}

	// Both begun before either returns: the second does not displace the first.
	first := connect("Archive")
	second := connect("Scans")

	for name, token := range map[string]string{
		"no session":                    "",
		"a session that does not exist": "forged",
		"a colleague's session":         "colleague",
		"the same person, another org":  "other-workspace",
	} {
		rec := callback(first, token)
		location := rec.Header().Get("Location")
		if rec.Code != http.StatusFound || !strings.Contains(location, "connected=0") || !strings.Contains(location, "reason=") {
			t.Fatalf("%s: %d %q, want the failure page with its reason", name, rec.Code, location)
		}
		if !stateLeft(first) {
			t.Fatalf("%s: the refused callback redeemed the state", name)
		}
	}
	if got := calls.Load(); got != 0 {
		t.Fatalf("a refused callback spent the code at the provider (%d token requests)", got)
	}

	// The session that began it.
	connected("the session that began it", second, callback(second, "began-it"))
	// Begun on another host; finished in the same person's session, in the same
	// workspace, on the callback's host.
	connected("the person's session on the callback host", first, callback(first, "callback-host"))
	if got := calls.Load(); got != 2 {
		t.Fatalf("%d token requests, want one per finished connect", got)
	}
}
