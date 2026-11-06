package integration

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/platform/netguard"
)

// fakeTokenHub is Token Hub's token endpoint and usage: the token answer carries an API
// key (scope tokenhub:key) once the PKCE verifier matches the challenge the connect sent.
func fakeTokenHub(t *testing.T, challenge *string) *httptest.Server {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("POST /oauth/token", func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		sum := sha256.Sum256([]byte(r.PostForm.Get("code_verifier")))
		if base64.RawURLEncoding.EncodeToString(sum[:]) != *challenge || r.PostForm.Get("code") != "the-code" {
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte(`{"error":"invalid_grant"}`))
			return
		}
		_, _ = w.Write([]byte(`{"access_token":"an-hour","token_type":"Bearer","expires_in":3600,
			"id_token":"x.y.z","scope":"openid profile tokenhub:key","api_key":"sk-test","base_url":"https://api.tokenhub.mn/v1"}`))
	})
	mux.HandleFunc("GET /api/usage/self", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer sk-test" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		// 1,000,000 units = $2 = ₮6,800 at 3,400 ₮/$; this month 250,000 units = ₮1,700.
		_, _ = w.Write([]byte(`{"success":true,"data":{"quota_per_unit":500000,"user":{"display_name":"Бат"},
			"wallet":{"quota":1000000},"organization":null,"month":{"requests":12,"quota":250000},
			"currency":{"code":"MNT","per_usd":3400}}}`))
	})
	server := httptest.NewServer(mux)
	t.Cleanup(server.Close)
	original := hubAPIBase
	hubAPIBase = server.URL
	t.Cleanup(func() { hubAPIBase = original })
	withTokenEndpoint(t, ProviderTokenHub, server.URL+"/oauth/token")
	return server
}

func TestTokenHubConnectsWithPKCEAndKeepsTheAPIKey(t *testing.T) {
	t.Setenv(encryptionKeyEnv, "tokenhub-test-key")
	t.Setenv(netguard.AllowPrivateEnv, "true") // the fake Token Hub is on loopback
	t.Setenv("TOKENHUB_OAUTH_CLIENT_ID", "th_client")
	t.Setenv("TOKENHUB_OAUTH_CLIENT_SECRET", "secret")
	resetKeyForTest()
	var challenge string
	fakeTokenHub(t, &challenge)

	pool := testPool(t)
	m := NewManager(pool)
	ctx := context.Background()
	tenantID := newTenant(t, pool)
	userID := newUser(t, pool, tenantID)
	conn, err := m.Create(ctx, tenantID, SaveRequest{Provider: ProviderTokenHub, Name: "Token Hub"})
	if err != nil {
		t.Fatalf("create: %v", err)
	}

	authURL, err := m.BeginConnect(ctx, tenantID, userID, conn.ID)
	if err != nil {
		t.Fatalf("begin: %v", err)
	}
	u, _ := url.Parse(authURL)
	q := u.Query()
	if u.Host != "sso.tokenhub.mn" || q.Get("code_challenge_method") != "S256" || q.Get("scope") != "openid profile tokenhub:key" {
		t.Fatalf("authorization URL = %s; want Token Hub with S256 PKCE and the key scope", authURL)
	}
	challenge = q.Get("code_challenge")

	res, err := m.CompleteConnect(ctx, q.Get("state"), "the-code")
	if err != nil {
		t.Fatalf("complete: %v", err)
	}
	if !res.Connector.Connected || res.Connector.AccountLabel != "Бат" {
		t.Fatalf("connector = %+v; want connected as Бат", res.Connector)
	}
	tok, err := m.store.tokens(ctx, tenantID, conn.ID)
	if err != nil || tok.AccessToken != "sk-test" || !tok.ExpiresAt.IsZero() {
		t.Fatalf("stored grant = %+v, %v; want the API key, without expiry", tok, err)
	}

	if got := m.TokenHubKey(ctx, tenantID); got != "sk-test" {
		t.Fatalf("TokenHubKey = %q; want the connected key, for the assistant", got)
	}
	if got := m.TokenHubKey(ctx, newTenant(t, pool)); got != "" {
		t.Fatalf("another workspace's TokenHubKey = %q; want none", got)
	}

	usage, err := m.TokenHubUsage(ctx, tenantID, conn.ID)
	if err != nil {
		t.Fatalf("usage: %v", err)
	}
	if usage.Balance == nil || *usage.Balance != 6800 || usage.Month != 1700 || usage.Requests != 12 {
		t.Fatalf("usage = %+v; want ₮6,800 balance, ₮1,700 and 12 requests this month", usage)
	}
}
