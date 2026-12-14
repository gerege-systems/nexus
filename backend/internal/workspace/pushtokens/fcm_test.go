package pushtokens

import (
	"bytes"
	"context"
	"crypto"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// testRSAKey is one 2048-bit key for the whole file: generating one per test
// is most of the time these tests would take.
var testRSAKey = sync.OnceValue(func() *rsa.PrivateKey {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		panic(err)
	}
	return key
})

// fcmAnswerFor is what the fake answers a send to one token.
type fcmAnswerFor struct {
	status int
	body   string
}

// fakeFCM is Google's token endpoint and FCM's send endpoint on one server: it
// checks what Google checks and answers what the test tells it to.
type fakeFCM struct {
	t   *testing.T
	key *rsa.PublicKey

	mu          sync.Mutex
	exchanges   int
	tokenStatus int    // 0 is 200
	tokenBody   string // used when tokenStatus is not 200
	expiresIn   int64
	issued      string
	rejectAll   bool // refuse every access token, a fresh one included
	answers     map[string]fcmAnswerFor
	received    []map[string]any
	authHeaders []string
}

func (f *fakeFCM) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	switch r.URL.Path {
	case "/token":
		f.exchanges++
		if err := r.ParseForm(); err != nil {
			f.t.Errorf("token form: %v", err)
		}
		if r.PostForm.Get("grant_type") != "urn:ietf:params:oauth:grant-type:jwt-bearer" {
			f.t.Errorf("grant_type = %q", r.PostForm.Get("grant_type"))
		}
		f.verifyAssertion(r.PostForm.Get("assertion"))
		if f.tokenStatus != 0 && f.tokenStatus != http.StatusOK {
			w.WriteHeader(f.tokenStatus)
			_, _ = io.WriteString(w, f.tokenBody)
			return
		}
		f.issued = "ya29.access-" + string(rune('a'+f.exchanges))
		_ = json.NewEncoder(w).Encode(map[string]any{"access_token": f.issued, "expires_in": f.expiresIn, "token_type": "Bearer"})
	case "/v1/projects/nexus-test-1/messages:send":
		f.authHeaders = append(f.authHeaders, r.Header.Get("authorization"))
		if f.rejectAll || r.Header.Get("authorization") != "Bearer "+f.issued {
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = io.WriteString(w, `{"error":{"code":401,"status":"UNAUTHENTICATED"}}`)
			return
		}
		var body map[string]any
		raw, _ := io.ReadAll(r.Body)
		if err := json.Unmarshal(raw, &body); err != nil {
			f.t.Errorf("message is not JSON: %s", raw)
		}
		f.received = append(f.received, body)
		token, _ := body["message"].(map[string]any)["token"].(string)
		if a, ok := f.answers[token]; ok {
			w.WriteHeader(a.status)
			_, _ = io.WriteString(w, a.body)
			return
		}
		_, _ = io.WriteString(w, `{"name":"projects/nexus-test-1/messages/0:1"}`)
	default:
		f.t.Errorf("unexpected %s %s", r.Method, r.URL.Path)
		w.WriteHeader(http.StatusNotFound)
	}
}

func (f *fakeFCM) verifyAssertion(jwt string) {
	parts := strings.Split(jwt, ".")
	if len(parts) != 3 {
		f.t.Errorf("assertion is not a JWT: %d parts", len(parts))
		return
	}
	var header map[string]string
	raw, _ := base64.RawURLEncoding.DecodeString(parts[0])
	_ = json.Unmarshal(raw, &header)
	if header["alg"] != "RS256" {
		f.t.Errorf("JWT header = %v", header)
	}
	var claims map[string]any
	raw, _ = base64.RawURLEncoding.DecodeString(parts[1])
	_ = json.Unmarshal(raw, &claims)
	if claims["iss"] != "push@nexus-test-1.iam.gserviceaccount.com" || claims["scope"] != fcmScope ||
		claims["aud"] != fcmTokenURI {
		f.t.Errorf("JWT claims = %v", claims)
	}
	iat, _ := claims["iat"].(float64)
	exp, _ := claims["exp"].(float64)
	if exp-iat != 3600 {
		f.t.Errorf("JWT lifetime = %v s", exp-iat)
	}
	sig, _ := base64.RawURLEncoding.DecodeString(parts[2])
	digest := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	if err := rsa.VerifyPKCS1v15(f.key, crypto.SHA256, digest[:], sig); err != nil {
		f.t.Errorf("JWT signature does not verify with the key's public half: %v", err)
	}
}

func (f *fakeFCM) exchanged() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.exchanges
}

// refuseTokens makes the token endpoint answer status with body from now on.
func (f *fakeFCM) refuseTokens(status int, body string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.tokenStatus, f.tokenBody = status, body
}

func (f *fakeFCM) count() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.received)
}

// serviceAccountJSON is a service account the way Firebase hands one out.
func serviceAccountJSON(t *testing.T, edit func(map[string]string)) []byte {
	t.Helper()
	der, err := x509.MarshalPKCS8PrivateKey(testRSAKey())
	if err != nil {
		t.Fatal(err)
	}
	sa := map[string]string{
		"type":           "service_account",
		"project_id":     "nexus-test-1",
		"private_key_id": "abc123",
		"private_key":    string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der})),
		"client_email":   "push@nexus-test-1.iam.gserviceaccount.com",
		"token_uri":      "https://oauth2.googleapis.com/token",
	}
	if edit != nil {
		edit(sa)
	}
	raw, _ := json.Marshal(sa)
	return raw
}

// testFCM is a client built through fcmFromEnv whose two Google endpoints are
// one fake.
func testFCM(t *testing.T) (*fcmClient, *fakeFCM) {
	t.Helper()
	path := filepath.Join(t.TempDir(), "firebase.json")
	if err := os.WriteFile(path, serviceAccountJSON(t, nil), 0o400); err != nil {
		t.Fatal(err)
	}
	t.Setenv("FCM_SERVICE_ACCOUNT_PATH", path)
	client, err := fcmFromEnv()
	if err != nil || client == nil {
		t.Fatalf("fcmFromEnv = %v, %v", client, err)
	}
	if client.tokenURL != fcmTokenURI || client.sendHost != fcmSendHost {
		t.Fatalf("defaults are not Google's: %q %q", client.tokenURL, client.sendHost)
	}
	fake := &fakeFCM{t: t, key: &testRSAKey().PublicKey, expiresIn: 3599, answers: map[string]fcmAnswerFor{}}
	srv := httptest.NewTLSServer(fake)
	t.Cleanup(srv.Close)
	client.tokenURL, client.sendHost = srv.URL+"/token", srv.URL
	client.http = srv.Client()
	client.http.Timeout = 5 * time.Second
	return client, fake
}

func TestFCMConfiguration(t *testing.T) {
	t.Setenv("FCM_SERVICE_ACCOUNT_PATH", "")
	if client, err := fcmFromEnv(); client != nil || err != nil {
		t.Fatalf("nothing set: %v, %v — want off without an error", client, err)
	}
	t.Setenv("FCM_SERVICE_ACCOUNT_PATH", filepath.Join(t.TempDir(), "missing.json"))
	if client, err := fcmFromEnv(); client != nil || err == nil {
		t.Fatal("a path that does not exist was accepted")
	}

	der, _ := x509.MarshalPKCS8PrivateKey(testRSAKey())
	pkcs1 := string(pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(testRSAKey())}))
	for _, tc := range []struct {
		name string
		raw  []byte
		ok   bool
	}{
		{"as Firebase hands it out", serviceAccountJSON(t, nil), true},
		{"no token_uri", serviceAccountJSON(t, func(m map[string]string) { delete(m, "token_uri") }), true},
		{"a PKCS#1 key", serviceAccountJSON(t, func(m map[string]string) { m["private_key"] = pkcs1 }), true},
		{"not JSON", []byte("project_id=nexus"), false},
		{"no project", serviceAccountJSON(t, func(m map[string]string) { delete(m, "project_id") }), false},
		{"no client_email", serviceAccountJSON(t, func(m map[string]string) { m["client_email"] = "" }), false},
		{"no key", serviceAccountJSON(t, func(m map[string]string) { delete(m, "private_key") }), false},
		{"key not PEM", serviceAccountJSON(t, func(m map[string]string) { m["private_key"] = "MIIE" }), false},
		{"key not DER", serviceAccountJSON(t, func(m map[string]string) {
			m["private_key"] = string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der[:len(der)/2]}))
		}), false},
		{"another token host", serviceAccountJSON(t, func(m map[string]string) { m["token_uri"] = "https://evil.example/token" }), false},
		{"token over http", serviceAccountJSON(t, func(m map[string]string) { m["token_uri"] = "http://oauth2.googleapis.com/token" }), false},
		{"a user credential", serviceAccountJSON(t, func(m map[string]string) { m["type"] = "authorized_user" }), false},
	} {
		client, err := parseFCMServiceAccount(tc.raw)
		if tc.ok && (client == nil || err != nil) {
			t.Errorf("%s: refused: %v", tc.name, err)
		}
		if !tc.ok && (client != nil || err == nil) {
			t.Errorf("%s: accepted", tc.name)
		}
	}
}

func TestFCMNotRSAKeyIsRefused(t *testing.T) {
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	ec, _ := x509.MarshalPKCS8PrivateKey(key)
	raw := serviceAccountJSON(t, func(m map[string]string) {
		m["private_key"] = string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: ec}))
	})
	if _, err := parseFCMServiceAccount(raw); err == nil || !strings.Contains(err.Error(), "not an RSA key") {
		t.Fatalf("an EC key: %v", err)
	}
}

// The access token is fetched once and reused until five minutes before it
// expires; a refused one is dropped.
func TestFCMAccessTokenIsCached(t *testing.T) {
	client, fake := testFCM(t)
	ctx := context.Background()
	now := time.Now()
	a, err := client.accessToken(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := client.accessToken(ctx, now.Add(50*time.Minute))
	if a != b || fake.exchanged() != 1 {
		t.Fatalf("not reused: a==b %v, %d exchanges", a == b, fake.exchanged())
	}
	c, _ := client.accessToken(ctx, now.Add(56*time.Minute))
	if c == a || fake.exchanged() != 2 {
		t.Fatalf("not renewed near expiry: %d exchanges", fake.exchanged())
	}
	client.forget()
	if _, err := client.accessToken(ctx, now.Add(57*time.Minute)); err != nil || fake.exchanged() != 3 {
		t.Fatalf("a forgotten token was reused: %v, %d exchanges", err, fake.exchanged())
	}
}

// A failed exchange is not repeated for thirty seconds.
func TestFCMExchangeFailureBacksOff(t *testing.T) {
	client, fake := testFCM(t)
	ctx := context.Background()
	now := time.Now()
	fake.refuseTokens(http.StatusServiceUnavailable, `{}`)
	if _, err := client.accessToken(ctx, now); err == nil {
		t.Fatal("a 503 gave a token")
	}
	_, err := client.accessToken(ctx, now.Add(29*time.Second))
	if err == nil || fake.exchanged() != 1 {
		t.Fatalf("within the backoff: %v, %d exchanges", err, fake.exchanged())
	}
	fake.refuseTokens(http.StatusOK, "")
	if _, err := client.accessToken(ctx, now.Add(31*time.Second)); err != nil || fake.exchanged() != 2 {
		t.Fatalf("after the backoff: %v, %d exchanges", err, fake.exchanged())
	}
	// A refusal is remembered as one.
	client.forget()
	fake.refuseTokens(http.StatusBadRequest, `{"error":"invalid_grant"}`)
	_, _ = client.accessToken(ctx, now.Add(2*time.Hour))
	if _, err := client.accessToken(ctx, now.Add(2*time.Hour+time.Second)); !errors.Is(err, errFCMMisconfigured) || fake.exchanged() != 3 {
		t.Fatalf("a remembered refusal: %v, %d exchanges", err, fake.exchanged())
	}
}

func TestFCMTokenExchangeRefusals(t *testing.T) {
	for _, tc := range []struct {
		status int
		body   string
		want   fcmResult
	}{
		{http.StatusBadRequest, `{"error":"invalid_grant","error_description":"Invalid JWT Signature."}`, fcmMisconfigured},
		{http.StatusUnauthorized, `{"error":"unauthorized_client"}`, fcmMisconfigured},
		{http.StatusInternalServerError, `{}`, fcmFailed},
		{http.StatusTooManyRequests, `{}`, fcmFailed},
	} {
		client, fake := testFCM(t)
		fake.refuseTokens(tc.status, tc.body)
		got, err := client.send(context.Background(), "android-token-0001", pendingPush{id: "n1", kind: "k", title: "t", body: "b"})
		if got != tc.want {
			t.Errorf("token endpoint %d: %v (%v), want %v", tc.status, got, err, tc.want)
		}
		if fake.count() != 0 {
			t.Errorf("token endpoint %d: a message was sent without an access token", tc.status)
		}
		if tc.want == fcmMisconfigured && !errors.Is(err, errFCMMisconfigured) {
			t.Errorf("token endpoint %d: %v is not errFCMMisconfigured", tc.status, err)
		}
	}
}

func TestFCMSendOutcomes(t *testing.T) {
	client, fake := testFCM(t)
	const fcmErr = `{"@type":"type.googleapis.com/google.firebase.fcm.v1.FcmError","errorCode":"%s"}`
	errBody := func(code int, status, message, errorCode string, field string) string {
		details := []string{}
		if errorCode != "" {
			details = append(details, strings.Replace(fcmErr, "%s", errorCode, 1))
		}
		if field != "" {
			details = append(details, `{"@type":"type.googleapis.com/google.rpc.BadRequest","fieldViolations":[{"field":"`+field+`","description":"x"}]}`)
		}
		b, _ := json.Marshal(map[string]any{"error": map[string]any{
			"code": code, "message": message, "status": status, "details": json.RawMessage("[" + strings.Join(details, ",") + "]"),
		}})
		return string(b)
	}
	fake.answers["uninstalled-token"] = fcmAnswerFor{404, errBody(404, "NOT_FOUND", "Requested entity was not found.", "UNREGISTERED", "")}
	fake.answers["garbled-token"] = fcmAnswerFor{400, errBody(400, "INVALID_ARGUMENT", "Invalid registration token", "INVALID_ARGUMENT", "message.token")}
	fake.answers["malformed-token"] = fcmAnswerFor{400, errBody(400, "INVALID_ARGUMENT", "The registration token is not a valid FCM registration token", "INVALID_ARGUMENT", "")}
	fake.answers["bad-message-token"] = fcmAnswerFor{400, errBody(400, "INVALID_ARGUMENT", "Invalid value at 'message.data'", "INVALID_ARGUMENT", "message.data")}
	fake.answers["bare-404-token"] = fcmAnswerFor{404, errBody(404, "NOT_FOUND", "Requested entity was not found.", "", "")}
	fake.answers["throttled-token"] = fcmAnswerFor{429, errBody(429, "RESOURCE_EXHAUSTED", "Quota exceeded", "QUOTA_EXCEEDED", "")}
	fake.answers["busy-token"] = fcmAnswerFor{503, errBody(503, "UNAVAILABLE", "", "UNAVAILABLE", "")}
	fake.answers["internal-token"] = fcmAnswerFor{500, `not json`}
	fake.answers["other-project-token"] = fcmAnswerFor{403, errBody(403, "PERMISSION_DENIED", "SenderId mismatch", "SENDER_ID_MISMATCH", "")}

	ctx := context.Background()
	p := pendingPush{id: "n1", kind: "notes.note.shared", title: "t", body: "b"}
	for _, tc := range []struct {
		token string
		want  fcmResult
	}{
		{"phone-token", fcmSent},
		{"uninstalled-token", fcmGone},            // the app was removed
		{"garbled-token", fcmGone},                // the token field is what is wrong
		{"malformed-token", fcmGone},              // ... said in the message only
		{"bad-message-token", fcmFailed},          // the message is wrong, not the token
		{"bare-404-token", fcmFailed},             // no UNREGISTERED: not proof the token is dead
		{"throttled-token", fcmFailed},            // keep the token
		{"busy-token", fcmFailed},                 // keep the token
		{"internal-token", fcmFailed},             // keep the token
		{"other-project-token", fcmMisconfigured}, // the service account is wrong, not the token
	} {
		got, err := client.send(ctx, tc.token, p)
		if got != tc.want {
			t.Errorf("%s: %v (%v), want %v", tc.token, got, err, tc.want)
		}
		if err != nil && strings.Contains(err.Error(), tc.token) {
			t.Errorf("%s: the error names the token: %v", tc.token, err)
		}
	}
	if fake.exchanged() != 1 {
		t.Errorf("%d token exchanges for one hour of sends, want 1", fake.exchanged())
	}

	// Google refusing one access token: a fresh one is fetched and the send
	// goes through.
	fake.mu.Lock()
	fake.issued = "revoked"
	fake.mu.Unlock()
	if got, err := client.send(ctx, "phone-token", p); got != fcmSent || fake.exchanged() != 2 {
		t.Fatalf("a revoked access token: %v (%v), %d exchanges", got, err, fake.exchanged())
	}
	// Refusing the fresh one too: misconfigured, the token kept, and the next
	// send fetches another.
	fake.mu.Lock()
	fake.rejectAll = true
	fake.mu.Unlock()
	if got, err := client.send(ctx, "phone-token", p); got != fcmMisconfigured || !errors.Is(err, errFCMMisconfigured) || fake.exchanged() != 3 {
		t.Fatalf("every access token refused: %v (%v), %d exchanges", got, err, fake.exchanged())
	}
	fake.mu.Lock()
	fake.rejectAll = false
	fake.mu.Unlock()
	if got, err := client.send(ctx, "phone-token", p); got != fcmSent || fake.exchanged() != 4 {
		t.Fatalf("after the refusals: %v (%v), %d exchanges", got, err, fake.exchanged())
	}
}

func TestFCMRefusalIsLoggedOnce(t *testing.T) {
	var buf bytes.Buffer
	prev := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(&buf, nil)))
	t.Cleanup(func() { slog.SetDefault(prev) })

	client, _ := testFCM(t)
	refused := errors.New("refused")
	client.reportRefusal(refused)
	client.reportRefusal(refused)
	if n := strings.Count(buf.String(), "Firebase refused"); n != 1 {
		t.Fatalf("logged %d times, want once", n)
	}
	// A send that goes through re-arms it.
	if got, err := client.send(context.Background(), "phone-token", pendingPush{id: "n", kind: "k", title: "t", body: "b"}); got != fcmSent {
		t.Fatalf("%v %v", got, err)
	}
	client.reportRefusal(refused)
	if n := strings.Count(buf.String(), "Firebase refused"); n != 2 {
		t.Fatalf("logged %d times after recovering, want twice", n)
	}
}

func TestFCMMessage(t *testing.T) {
	client, fake := testFCM(t)
	p := pendingPush{id: "0b5c6c1e-0000-4000-8000-000000000001", kind: "notes.note.shared",
		title: "Тэмдэглэл хуваалцлаа", body: "Төлөвлөгөө", link: "/apps/notes"}
	if got, err := client.send(context.Background(), "phone-token", p); got != fcmSent {
		t.Fatalf("%v %v", got, err)
	}
	fake.mu.Lock()
	auth, issued, sent := fake.authHeaders[0], fake.issued, fake.received[0]
	fake.mu.Unlock()
	if auth != "Bearer "+issued {
		t.Errorf("authorization = %q", auth)
	}
	raw, _ := json.Marshal(sent)
	var got struct {
		Message struct {
			Token        string            `json:"token"`
			Notification map[string]string `json:"notification"`
			Data         map[string]string `json:"data"`
			Android      struct {
				Priority     string            `json:"priority"`
				TTL          string            `json:"ttl"`
				Notification map[string]string `json:"notification"`
			} `json:"android"`
		} `json:"message"`
	}
	if err := json.Unmarshal(raw, &got); err != nil {
		t.Fatal(err)
	}
	m := got.Message
	want := map[string]string{"notification_id": p.id, "kind": p.kind, "title": p.title, "body": p.body, "link": p.link}
	if m.Token != "phone-token" || m.Notification["title"] != p.title || m.Notification["body"] != p.body ||
		len(m.Data) != len(want) || m.Android.Priority != "HIGH" || m.Android.TTL != "3600s" ||
		m.Android.Notification["channel_id"] != "notices" {
		t.Fatalf("message = %s", raw)
	}
	for k, v := range want {
		if m.Data[k] != v {
			t.Errorf("data[%s] = %q, want %q", k, m.Data[k], v)
		}
	}

	// No link: no key, rather than an empty one.
	body, _ := fcmMessage("phone-token", pendingPush{id: "1", kind: "k", title: "t", body: "b"})
	if strings.Contains(string(body), `"link"`) {
		t.Errorf("an empty link was sent: %s", body)
	}

	// Too long for FCM: the body is cut, in both places.
	long := pendingPush{id: "1", kind: "notes.note.shared", title: "Тэмдэглэл", body: strings.Repeat("Гэрэгэ ", 2000), link: "/apps/notes"}
	body, err := fcmMessage(strings.Repeat("t", 160), long)
	if err != nil {
		t.Fatal(err)
	}
	if len(body) > fcmMaxMessage {
		t.Fatalf("message is %d bytes", len(body))
	}
	var cut fcmPayload
	if err := json.Unmarshal(body, &cut); err != nil {
		t.Fatal(err)
	}
	if !strings.HasSuffix(cut.Message.Notification.Body, "…") || cut.Message.Data["body"] != cut.Message.Notification.Body ||
		cut.Message.Data["kind"] != long.kind || cut.Message.Data["link"] != long.link {
		t.Fatalf("cut message = %s", body)
	}
}
