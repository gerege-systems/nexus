package identity

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/workspace/ssoclient"
)

// mockPersonGeID is the Gerege number the mock e-ID gives its default person.
const mockPersonGeID = 400080

// openedBy makes f's fake provider an embed host: a Gerege platform whose
// launch tokens f.launch signs.
func (f *bindFixture) openedBy(t *testing.T, samePerson bool) {
	t.Helper()
	host := &EmbedHost{ID: "gerege", Kind: "oidc", Name: "Gerege", Issuer: f.google.server.URL, Audience: "app_mini", SamePerson: samePerson,
		verifier: ssoclient.New(ssoclient.Config{Issuer: f.google.server.URL, ClientID: "app_mini"})}
	t.Cleanup(func() { SetEmbedHosts(nil) })
	SetEmbedHosts(func() string { return "test" })
	// LoadEmbedHosts takes https issuers only; the fake provider is loopback.
	f.server.embed.raw, f.server.embed.read, f.server.embed.hosts = "test", true, map[string]*EmbedHost{"gerege": host}
}

// launch is a launch token as ssoprovider.MintLaunchToken signs one.
func (f *bindFixture) launch(geID int64, change map[string]any) string {
	claims := map[string]any{"iss": f.google.server.URL, "aud": "app_mini", "sub": f.google.subject, "name": "Бат",
		"nonce": uuid.NewString(), "iat": time.Now().Unix(), "exp": time.Now().Add(5 * time.Minute).Unix()}
	if geID != 0 {
		claims["ge_id"] = geID
	}
	for name, value := range change {
		claims[name] = value
	}
	return f.google.signIDToken(claims)
}

func (f *bindFixture) exchange(t *testing.T, token string) (int, map[string]string) {
	t.Helper()
	body, _ := json.Marshal(map[string]string{"host": "gerege", "payload": token})
	rec := httptest.NewRecorder()
	f.server.HandleEmbedExchange(rec, httptest.NewRequest(http.MethodPost, "/api/v1/auth/embed/exchange", strings.NewReader(string(body))))
	f.callbackCookies = rec.Result().Cookies()
	var answer map[string]string
	_ = json.Unmarshal(rec.Body.Bytes(), &answer)
	return rec.Code, answer
}

func (f *bindFixture) linkedTo(t *testing.T) string {
	t.Helper()
	owner, _ := f.server.ssoIdentityOwner(context.Background(), f.google.server.URL, f.google.subject)
	return owner
}

// The whole life of a mini app's sign-in: the first launch is bound by e-ID to
// the citizen it names, the next signs that account in, and no token does
// either twice.
func TestALaunchIsBoundOnceAndEachTokenSignsInOnce(t *testing.T) {
	f := newBindFixture(t)
	f.openedBy(t, true)

	first := f.launch(mockPersonGeID, nil)
	code, answer := f.exchange(t, first)
	if code != http.StatusOK || answer["status"] != "bind" {
		t.Fatalf("a first launch: %d %v, want the binding", code, answer)
	}
	token := bindingTokenFrom(t, answer["bind_url"])
	if rec := f.completeEID(t, token); rec.Code != http.StatusOK {
		t.Fatalf("the person's own e-ID was refused: %d %s", rec.Code, rec.Body)
	}
	if owner := f.linkedTo(t); owner != f.userID {
		t.Fatalf("the launch is linked to %q, want the e-ID account %s", owner, f.userID)
	}

	// The token that parked the binding would sign in now that it is linked.
	if code, _ := f.exchange(t, first); code != http.StatusUnauthorized {
		t.Fatalf("a used launch token: %d, want 401", code)
	}
	next := f.launch(mockPersonGeID, nil)
	if code, answer := f.exchange(t, next); code != http.StatusOK || answer["status"] != "signed_in" {
		t.Fatalf("the next launch: %d %v, want signed_in", code, answer)
	}
	if code, _ := f.exchange(t, next); code != http.StatusUnauthorized {
		t.Fatalf("the same launch again: %d, want 401", code)
	}

	// The same signature spelled with other spare bits is the same token.
	raw := []byte(next)
	last := strings.IndexByte("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", raw[len(raw)-1])
	raw[len(raw)-1] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[last^1]
	sig := func(token string) string {
		b, _ := base64.RawURLEncoding.DecodeString(token[strings.LastIndexByte(token, '.')+1:])
		return string(b)
	}
	if sig(string(raw)) != sig(next) {
		t.Fatal("the respelled token is another signature; the check below would prove nothing")
	}
	if code, _ := f.exchange(t, string(raw)); code != http.StatusUnauthorized {
		t.Fatalf("a respelled used token: %d, want 401", code)
	}
}

func TestALaunchForSomebodyElseIsRefused(t *testing.T) {
	f := newBindFixture(t)
	f.openedBy(t, true)

	for name, change := range map[string]map[string]any{
		"another client":  {"aud": "app_other"},
		"another issuer":  {"iss": "https://evil.example"},
		"expired":         {"exp": time.Now().Add(-10 * time.Minute).Unix()},
		"no expiry":       {"exp": nil},
		"no person":       {"sub": ""},
		"from the future": {"iat": time.Now().Add(time.Hour).Unix()},
	} {
		if code, _ := f.exchange(t, f.launch(mockPersonGeID, change)); code != http.StatusUnauthorized {
			t.Errorf("%s: %d, want 401", name, code)
		}
	}
	if code, answer := f.exchange(t, f.launch(0, nil)); code != http.StatusForbidden || answer["code"] != "HOST_EID_REQUIRED" {
		t.Errorf("a person the host never proved with e-ID: %d %v, want 403 HOST_EID_REQUIRED", code, answer)
	}

	// A launch link sent to a citizen, who approves with their own e-ID.
	_, answer := f.exchange(t, f.launch(mockPersonGeID+1, nil))
	token := bindingTokenFrom(t, answer["bind_url"])
	if rec := f.completeEID(t, token); rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), "SIGN_IN_REFUSED") {
		t.Fatalf("somebody else's e-ID: %d %s, want 403 SIGN_IN_REFUSED", rec.Code, rec.Body)
	}
	if owner := f.linkedTo(t); owner != "" {
		t.Fatalf("the sender's host account was linked to %s", owner)
	}
	if _, err := f.server.loadBinding(context.Background(), token); err == nil {
		t.Error("the refused binding can still be redeemed")
	}
}

// A host that is not a Gerege platform names nobody's number: e-ID alone decides, as before.
func TestAnotherHostsLaunchIsBoundByEIDAlone(t *testing.T) {
	f := newBindFixture(t)
	f.openedBy(t, false)
	_, answer := f.exchange(t, f.launch(0, nil))
	if rec := f.completeEID(t, bindingTokenFrom(t, answer["bind_url"])); rec.Code != http.StatusOK {
		t.Fatalf("binding: %d %s", rec.Code, rec.Body)
	}
	if owner := f.linkedTo(t); owner != f.userID {
		t.Fatalf("linked to %q, want %s", owner, f.userID)
	}
}
