package pushtokens

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"io"
	"math/big"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// fakeAPNs is one APNs host: it checks what Apple checks and answers what the
// test tells it to for each device token.
type fakeAPNs struct {
	t       *testing.T
	key     *ecdsa.PublicKey
	answers map[string]struct {
		status int
		reason string
	}
	mu       sync.Mutex
	received []map[string]any
	headers  []http.Header
}

func (f *fakeAPNs) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.ProtoMajor != 2 {
		f.t.Errorf("APNs needs HTTP/2, got %s", r.Proto)
	}
	f.verifyBearer(strings.TrimPrefix(r.Header.Get("authorization"), "bearer "))
	token := strings.TrimPrefix(r.URL.Path, "/3/device/")
	var body map[string]any
	raw, _ := io.ReadAll(r.Body)
	if err := json.Unmarshal(raw, &body); err != nil {
		f.t.Errorf("payload is not JSON: %s", raw)
	}
	f.mu.Lock()
	f.received = append(f.received, body)
	f.headers = append(f.headers, r.Header.Clone())
	f.mu.Unlock()
	if a, ok := f.answers[token]; ok && a.status != http.StatusOK {
		w.WriteHeader(a.status)
		_ = json.NewEncoder(w).Encode(map[string]string{"reason": a.reason})
		return
	}
	w.WriteHeader(http.StatusOK)
}

func (f *fakeAPNs) verifyBearer(jwt string) {
	parts := strings.Split(jwt, ".")
	if len(parts) != 3 {
		f.t.Errorf("bearer is not a JWT: %q", jwt)
		return
	}
	var header map[string]string
	raw, _ := base64.RawURLEncoding.DecodeString(parts[0])
	_ = json.Unmarshal(raw, &header)
	if header["alg"] != "ES256" || header["kid"] != "KEYID12345" {
		f.t.Errorf("JWT header = %v", header)
	}
	sig, _ := base64.RawURLEncoding.DecodeString(parts[2])
	digest := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	if len(sig) != 64 || !ecdsa.Verify(f.key, digest[:], new(big.Int).SetBytes(sig[:32]), new(big.Int).SetBytes(sig[32:])) {
		f.t.Error("JWT signature does not verify with the key's public half")
	}
}

func (f *fakeAPNs) count() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.received)
}

func newFakeAPNs(t *testing.T, key *ecdsa.PublicKey) (*fakeAPNs, *httptest.Server) {
	f := &fakeAPNs{t: t, key: key, answers: map[string]struct {
		status int
		reason string
	}{}}
	srv := httptest.NewUnstartedServer(f)
	srv.EnableHTTP2 = true
	srv.StartTLS()
	t.Cleanup(srv.Close)
	return f, srv
}

// testAPNs is a client whose two hosts are fakes, built through apnsFromEnv
// from a .p8 written the way Apple hands one out.
func testAPNs(t *testing.T) (*apnsClient, *fakeAPNs, *fakeAPNs) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der, _ := x509.MarshalPKCS8PrivateKey(key)
	path := filepath.Join(t.TempDir(), "AuthKey_KEYID12345.p8")
	if err := os.WriteFile(path, pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}), 0o400); err != nil {
		t.Fatal(err)
	}
	t.Setenv("APNS_KEY_PATH", path)
	t.Setenv("APNS_KEY_ID", "KEYID12345")
	t.Setenv("APNS_TEAM_ID", "TEAM123456")
	client, err := apnsFromEnv()
	if err != nil || client == nil {
		t.Fatalf("apnsFromEnv = %v, %v", client, err)
	}
	production, prodSrv := newFakeAPNs(t, &key.PublicKey)
	sandbox, sandSrv := newFakeAPNs(t, &key.PublicKey)
	client.production, client.sandbox = prodSrv.URL, sandSrv.URL
	// Both fakes share httptest's one certificate authority.
	client.http = prodSrv.Client()
	client.http.Timeout = 5 * time.Second
	return client, production, sandbox
}

func TestAPNsConfigurationIsAllOrNothing(t *testing.T) {
	for _, env := range []map[string]string{
		{},
		{"APNS_KEY_ID": "K"},
		{"APNS_KEY_PATH": "/nonexistent.p8", "APNS_KEY_ID": "K", "APNS_TEAM_ID": "T"},
	} {
		for _, name := range []string{"APNS_KEY_PATH", "APNS_KEY_ID", "APNS_TEAM_ID"} {
			t.Setenv(name, env[name])
		}
		client, err := apnsFromEnv()
		if len(env) == 0 {
			if client != nil || err != nil {
				t.Errorf("nothing set: %v, %v — want off without an error", client, err)
			}
			continue
		}
		if client != nil || err == nil {
			t.Errorf("%v: accepted", env)
		}
	}
}

// The token is the same JWT for forty minutes, then a new one.
func TestAPNsProviderTokenIsReused(t *testing.T) {
	client, _, _ := testAPNs(t)
	now := time.Now()
	a, _ := client.providerToken(now)
	b, _ := client.providerToken(now.Add(39 * time.Minute))
	c, _ := client.providerToken(now.Add(41 * time.Minute))
	if a != b || a == c {
		t.Fatalf("reuse broken: a==b %v, a==c %v", a == b, a == c)
	}
}

func TestAPNsSendOutcomes(t *testing.T) {
	client, production, sandbox := testAPNs(t)
	production.answers["dev-token"] = struct {
		status int
		reason string
	}{400, "BadDeviceToken"}
	production.answers["dead-token"] = struct {
		status int
		reason string
	}{410, "Unregistered"}
	production.answers["bogus-token"] = struct {
		status int
		reason string
	}{400, "BadDeviceToken"}
	sandbox.answers["bogus-token"] = struct {
		status int
		reason string
	}{400, "BadDeviceToken"}
	production.answers["busy-token"] = struct {
		status int
		reason string
	}{503, "ServiceUnavailable"}

	ctx := context.Background()
	payload := []byte(`{"aps":{"alert":{"title":"t","body":"b"}}}`)
	for token, want := range map[string]apnsResult{
		"phone-token": apnsSent,   // production takes it
		"dev-token":   apnsSent,   // an Xcode build: sandbox takes it
		"dead-token":  apnsGone,   // uninstalled
		"bogus-token": apnsGone,   // neither host knows it
		"busy-token":  apnsFailed, // try again some other time; keep the token
	} {
		got, err := client.send(ctx, token, "mn.gerege.app", "id-1", payload)
		if got != want {
			t.Errorf("%s: %v (%v), want %v", token, got, err, want)
		}
	}
	if sandbox.count() != 2 {
		t.Errorf("sandbox was asked %d times, want 2 (only after a production BadDeviceToken)", sandbox.count())
	}
	h := production.headers[0]
	if h.Get("apns-topic") != "mn.gerege.app" || h.Get("apns-push-type") != "alert" || h.Get("apns-collapse-id") != "id-1" {
		t.Errorf("headers = %v", h)
	}
}

func TestPushPayloadFitsAPNs(t *testing.T) {
	body, err := pushPayload(pendingPush{id: "1", kind: "notes.note.shared", title: "Тэмдэглэл хуваалцлаа",
		body: strings.Repeat("Гэрэгэ ", 2000), link: "/apps/notes"})
	if err != nil {
		t.Fatal(err)
	}
	if len(body) > 4096 {
		t.Fatalf("payload is %d bytes", len(body))
	}
	var got struct {
		APS struct {
			Alert struct{ Title, Body string } `json:"alert"`
		} `json:"aps"`
		Kind, Link string
	}
	if err := json.Unmarshal(body, &got); err != nil {
		t.Fatal(err)
	}
	if got.Kind != "notes.note.shared" || got.Link != "/apps/notes" || got.APS.Alert.Title != "Тэмдэглэл хуваалцлаа" ||
		!strings.HasSuffix(got.APS.Alert.Body, "…") {
		t.Fatalf("%+v", got)
	}
}

func TestPushTokenRoundTrip(t *testing.T) {
	key := make([]byte, 32)
	t.Setenv("PUSH_TOKEN_ENCRYPTION_KEY", base64.StdEncoding.EncodeToString(key))
	sealed, err := encryptPushToken("a1b2c3d4e5f60718293a4b5c6d7e8f90")
	if err != nil {
		t.Fatal(err)
	}
	if got, err := decryptPushToken(sealed); err != nil || got != "a1b2c3d4e5f60718293a4b5c6d7e8f90" {
		t.Fatalf("%q %v", got, err)
	}
	key[0] = 1
	t.Setenv("PUSH_TOKEN_ENCRYPTION_KEY", base64.StdEncoding.EncodeToString(key))
	if _, err := decryptPushToken(sealed); err == nil {
		t.Fatal("decrypted under another key")
	}
}
