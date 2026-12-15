package pushtokens

import (
	"context"
	"encoding/json"
	"encoding/xml"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

const (
	testWNSSID    = "ms-app://s-1-15-2-1234567890-1234567890-1234567890-1234567890-1234567890-1234567890-1234567890"
	testWNSSecret = "wns-client-secret+/=value"
)

// wnsSend is one POST the fake saw at a channel.
type wnsSend struct {
	host, uri string
	header    http.Header
	body      string
}

// fakeWNS is Microsoft's token endpoint and every channel host on one server:
// the client's connections all reach it, whatever host they name. It checks
// what Microsoft checks and answers what the test tells it to.
type fakeWNS struct {
	t *testing.T

	mu          sync.Mutex
	exchanges   int
	tokenStatus int // 0 is 200
	tokenBody   string
	expiresIn   int64
	issued      string
	refuseAll   int            // answer every send with this status (401, 403), a fresh token's included
	answers     map[string]int // a channel's token query → the status its sends get
	received    []wnsSend
}

func (f *fakeWNS) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if r.URL.Path == "/accesstoken.srf" {
		f.exchanges++
		if err := r.ParseForm(); err != nil {
			f.t.Errorf("token form: %v", err)
		}
		if r.Header.Get("content-type") != "application/x-www-form-urlencoded" ||
			r.PostForm.Get("grant_type") != "client_credentials" || r.PostForm.Get("client_id") != testWNSSID ||
			r.PostForm.Get("client_secret") != testWNSSecret || r.PostForm.Get("scope") != "notify.windows.com" {
			f.t.Errorf("token request = %v", r.PostForm)
		}
		if f.tokenStatus != 0 && f.tokenStatus != http.StatusOK {
			w.WriteHeader(f.tokenStatus)
			_, _ = io.WriteString(w, f.tokenBody)
			return
		}
		f.issued = "EgAcAQMAAAAALYAAY-" + string(rune('a'+f.exchanges))
		_ = json.NewEncoder(w).Encode(map[string]any{"token_type": "bearer", "access_token": f.issued, "expires_in": f.expiresIn})
		return
	}
	raw, _ := io.ReadAll(r.Body)
	f.received = append(f.received, wnsSend{host: r.Host, uri: r.URL.RequestURI(), header: r.Header.Clone(), body: string(raw)})
	if f.refuseAll != 0 || r.Header.Get("authorization") != "Bearer "+f.issued {
		status := f.refuseAll
		if status == 0 {
			status = http.StatusUnauthorized
		}
		w.Header().Set("X-WNS-Error-Description", "Token expired")
		w.WriteHeader(status)
		return
	}
	if status, ok := f.answers[r.URL.Query().Get("token")]; ok {
		w.WriteHeader(status)
		return
	}
	w.Header().Set("X-WNS-Status", "received")
}

func (f *fakeWNS) exchanged() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.exchanges
}

func (f *fakeWNS) sends() []wnsSend {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]wnsSend(nil), f.received...)
}

func (f *fakeWNS) set(edit func(*fakeWNS)) {
	f.mu.Lock()
	defer f.mu.Unlock()
	edit(f)
}

// testWNS is a client built through wnsFromEnv whose every connection, the
// token endpoint's and each notify.windows.com channel's, reaches one fake.
func testWNS(t *testing.T) (*wnsClient, *fakeWNS) {
	t.Helper()
	path := filepath.Join(t.TempDir(), "wns-secret")
	if err := os.WriteFile(path, []byte(testWNSSecret+"\n"), 0o400); err != nil {
		t.Fatal(err)
	}
	t.Setenv("WNS_PACKAGE_SID", testWNSSID)
	t.Setenv("WNS_SECRET_PATH", path)
	client, err := wnsFromEnv()
	if err != nil || client == nil {
		t.Fatalf("wnsFromEnv = %v, %v", client, err)
	}
	if client.tokenURL != wnsTokenURL || client.secret != testWNSSecret {
		t.Fatalf("defaults: %q, secret trimmed %v", client.tokenURL, client.secret == testWNSSecret)
	}
	fake := &fakeWNS{t: t, expiresIn: 86400, answers: map[string]int{}}
	srv := httptest.NewTLSServer(fake)
	t.Cleanup(srv.Close)
	client.tokenURL = srv.URL + "/accesstoken.srf"
	transport := srv.Client().Transport.(*http.Transport).Clone()
	// The test certificate names example.com; every host is that server.
	transport.TLSClientConfig.ServerName = "example.com"
	addr := srv.Listener.Addr().String()
	transport.DialContext = func(ctx context.Context, network, _ string) (net.Conn, error) {
		var d net.Dialer
		return d.DialContext(ctx, network, addr)
	}
	client.http = &http.Client{Transport: transport, Timeout: 5 * time.Second, CheckRedirect: client.http.CheckRedirect}
	return client, fake
}

func channel(token string) string {
	return "https://wns2-sg2p.notify.windows.com/w/?token=" + token
}

func TestWNSConfiguration(t *testing.T) {
	secret := filepath.Join(t.TempDir(), "secret")
	if err := os.WriteFile(secret, []byte(testWNSSecret), 0o400); err != nil {
		t.Fatal(err)
	}
	empty := filepath.Join(t.TempDir(), "empty")
	if err := os.WriteFile(empty, []byte(" \n"), 0o400); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, sid, path string
		on, wantErr     bool
	}{
		{"neither", "", "", false, false},
		{"both", testWNSSID, secret, true, false},
		{"SID only", testWNSSID, "", false, true},
		{"secret only", "", secret, false, true},
		{"not a package SID", "GeregeSystems.Nexus_8wekyb3d8bbwe", secret, false, true},
		{"no secret file", testWNSSID, filepath.Join(t.TempDir(), "missing"), false, true},
		{"empty secret file", testWNSSID, empty, false, true},
	} {
		t.Setenv("WNS_PACKAGE_SID", tc.sid)
		t.Setenv("WNS_SECRET_PATH", tc.path)
		client, err := wnsFromEnv()
		if (client != nil) != tc.on || (err != nil) != tc.wantErr {
			t.Errorf("%s: %v, %v", tc.name, client, err)
		}
		if err != nil && strings.Contains(err.Error(), testWNSSecret) {
			t.Errorf("%s: the error carries the secret", tc.name)
		}
	}
}

func TestWNSChannelValidation(t *testing.T) {
	for _, tc := range []struct {
		uri string
		ok  bool
	}{
		{"https://db5p.notify.windows.com/?token=AwYAAAD%2bMpS6r4A", true},
		{"https://wns2-sg2p.notify.windows.com/w/?token=BQYAAAB", true},
		{"https://DB5P.Notify.Windows.com/?token=x", true},
		{"http://db5p.notify.windows.com/?token=x", false},
		{"https://notify.windows.com/?token=x", false},
		{"https://.notify.windows.com/?token=x", false},
		{"https://evilnotify.windows.com/?token=x", false},
		{"https://db5p.notify.windows.com.evil.example/?token=x", false},
		{"https://db5p.notify.windows.com./?token=x", false},
		{"https://user:pw@db5p.notify.windows.com/?token=x", false},
		{"https://db5p.notify.windows.com:8443/?token=x", false},
		{"https://db5p.notify.windows.com:443/?token=x", false},
		{"https://evil.example\\.notify.windows.com/", false},
		{"https://evil.example%2f.notify.windows.com/", false},
		{"https:db5p.notify.windows.com", false},
		{"//db5p.notify.windows.com/?token=x", false},
		{"https://127.0.0.1/?token=x", false},
		{"https://[::1]/.notify.windows.com", false},
		{"https://db5p.notify.windows.com/?token=" + strings.Repeat("A", wnsChannelMax), false},
		{"https://db5p.notify.windows.com/?token=abc ", false},
		{" https://db5p.notify.windows.com/?token=abc", false},
		{"https://db5p.notify.windows.com/?token=a\tb", false},
		{"https://db5p.notify.windows.com/?token=a\x7fb", false},
		{"", false},
	} {
		if got := validWNSChannel(tc.uri); got != tc.ok {
			t.Errorf("%q: %v, want %v", tc.uri, got, tc.ok)
		}
	}
}

// A WNS registration whose token is not a channel on Microsoft's notification
// hosts is refused before anything is stored: no database is reached.
func TestWNSRegistrationRefusesOtherHosts(t *testing.T) {
	h := New(nil)
	for _, token := range []string{
		"https://attacker.example/collect?token=abcdefgh",
		"http://db5p.notify.windows.com/?token=abcdefgh",
		"https://db5p.notify.windows.com.attacker.example/?token=abcdefgh",
		"not-a-uri-at-all-but-long-enough",
	} {
		r := httptest.NewRequest(http.MethodPost, "/api/v1/push-tokens",
			strings.NewReader(`{"provider":"wns","token":"`+token+`","app_id":"GeregeSystems.Nexus_8wekyb3d8bbwe"}`))
		claims := auth.UserClaims{UserID: "00000000-0000-4000-8000-000000000001", WorkspaceID: "00000000-0000-4000-8000-000000000002"}
		r = r.WithContext(auth.WithUserContext(nexus.WithWorkspaceID(r.Context(), claims.WorkspaceID), claims))
		w := httptest.NewRecorder()
		h.HandleRegisterPushToken(w, r)
		if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), "invalid WNS channel") {
			t.Errorf("%q: %d %s", token, w.Code, w.Body.String())
		}
	}
}

// The access token is fetched once and reused until five minutes before it
// expires; a refused one is dropped; a failed exchange is not repeated for
// thirty seconds.
func TestWNSAccessTokenIsCached(t *testing.T) {
	client, fake := testWNS(t)
	ctx := context.Background()
	now := time.Now()
	a, err := client.accessToken(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := client.accessToken(ctx, now.Add(23*time.Hour))
	if a != b || fake.exchanged() != 1 {
		t.Fatalf("not reused: a==b %v, %d exchanges", a == b, fake.exchanged())
	}
	c, _ := client.accessToken(ctx, now.Add(24*time.Hour-4*time.Minute))
	if c == a || fake.exchanged() != 2 {
		t.Fatalf("not renewed near expiry: %d exchanges", fake.exchanged())
	}
	client.forget()
	if _, err := client.accessToken(ctx, now.Add(24*time.Hour)); err != nil || fake.exchanged() != 3 {
		t.Fatalf("a forgotten token was reused: %v, %d exchanges", err, fake.exchanged())
	}

	client.forget()
	later := now.Add(48 * time.Hour)
	fake.set(func(f *fakeWNS) { f.tokenStatus = http.StatusServiceUnavailable })
	if _, err := client.accessToken(ctx, later); err == nil || errors.Is(err, errWNSMisconfigured) {
		t.Fatalf("a 503: %v", err)
	}
	if _, err := client.accessToken(ctx, later.Add(29*time.Second)); err == nil || fake.exchanged() != 4 {
		t.Fatalf("within the backoff: %v, %d exchanges", err, fake.exchanged())
	}
	fake.set(func(f *fakeWNS) { f.tokenStatus = 0 })
	if _, err := client.accessToken(ctx, later.Add(31*time.Second)); err != nil || fake.exchanged() != 5 {
		t.Fatalf("after the backoff: %v, %d exchanges", err, fake.exchanged())
	}
}

func TestWNSTokenExchangeRefusals(t *testing.T) {
	for _, tc := range []struct {
		status int
		want   wnsResult
	}{
		{http.StatusBadRequest, wnsMisconfigured},
		{http.StatusUnauthorized, wnsMisconfigured},
		{http.StatusInternalServerError, wnsFailed},
	} {
		client, fake := testWNS(t)
		fake.set(func(f *fakeWNS) {
			f.tokenStatus, f.tokenBody = tc.status, `{"error":"invalid_client","error_description":"Invalid client id"}`
		})
		got, err := client.send(context.Background(), channel("phone"), pendingPush{id: "n1", title: "t", body: "b"})
		if got != tc.want || (tc.want == wnsMisconfigured) != errors.Is(err, errWNSMisconfigured) {
			t.Errorf("token endpoint %d: %v (%v), want %v", tc.status, got, err, tc.want)
		}
		if len(fake.sends()) != 0 {
			t.Errorf("token endpoint %d: a channel was posted to without an access token", tc.status)
		}
		if err != nil && strings.Contains(err.Error(), testWNSSecret) {
			t.Errorf("token endpoint %d: the error carries the secret", tc.status)
		}
	}
}

func TestWNSSendOutcomes(t *testing.T) {
	client, fake := testWNS(t)
	fake.set(func(f *fakeWNS) {
		f.answers["other-package"] = http.StatusForbidden
		f.answers["expired"] = http.StatusGone
		f.answers["unknown"] = http.StatusNotFound
		f.answers["throttled"] = http.StatusNotAcceptable
		f.answers["too-big"] = http.StatusRequestEntityTooLarge
		f.answers["internal"] = http.StatusInternalServerError
		f.answers["busy"] = http.StatusServiceUnavailable
		f.answers["moved"] = http.StatusFound
	})
	ctx := context.Background()
	p := pendingPush{id: "n1", kind: "notes.note.shared", title: "t", body: "b"}
	for _, tc := range []struct {
		token string
		want  wnsResult
	}{
		{"live", wnsSent},
		{"other-package", wnsFailed}, // another app's channel: kept, the access token too
		{"expired", wnsGone},
		{"unknown", wnsGone},
		{"throttled", wnsFailed},
		{"too-big", wnsFailed},
		{"internal", wnsFailed},
		{"busy", wnsFailed},
		{"moved", wnsFailed}, // a redirect is not followed
	} {
		got, err := client.send(ctx, channel(tc.token), p)
		if got != tc.want {
			t.Errorf("%s: %v (%v), want %v", tc.token, got, err, tc.want)
		}
		if err != nil && strings.Contains(err.Error(), "notify.windows.com") {
			t.Errorf("%s: the error names the channel: %v", tc.token, err)
		}
	}
	if fake.exchanged() != 1 {
		t.Errorf("%d token exchanges for a day of sends, want 1", fake.exchanged())
	}

	// A stored channel on another host is never posted to: gone.
	n := len(fake.sends())
	if got, _ := client.send(ctx, "https://attacker.example/?token=x", p); got != wnsGone || len(fake.sends()) != n {
		t.Fatalf("another host: %v, %d posts", got, len(fake.sends())-n)
	}

	// WNS refusing one access token: a fresh one is fetched and the send goes
	// through.
	fake.set(func(f *fakeWNS) { f.issued = "revoked" })
	if got, err := client.send(ctx, channel("live"), p); got != wnsSent || fake.exchanged() != 2 {
		t.Fatalf("an expired access token: %v (%v), %d exchanges", got, err, fake.exchanged())
	}
	// Refusing the fresh one too: misconfigured, and the next send fetches
	// another.
	fake.set(func(f *fakeWNS) { f.refuseAll = http.StatusUnauthorized })
	if got, err := client.send(ctx, channel("live"), p); got != wnsMisconfigured || !errors.Is(err, errWNSMisconfigured) ||
		fake.exchanged() != 3 {
		t.Fatalf("every access token refused: %v (%v), %d exchanges", got, err, fake.exchanged())
	}
	fake.set(func(f *fakeWNS) { f.refuseAll = 0 })
	if got, err := client.send(ctx, channel("live"), p); got != wnsSent || fake.exchanged() != 4 {
		t.Fatalf("after the refusal: %v (%v), %d exchanges", got, err, fake.exchanged())
	}
	// A 403 is the channel's, not the token's: no retry, no fresh token.
	n = len(fake.sends())
	if got, _ := client.send(ctx, channel("other-package"), p); got != wnsFailed || fake.exchanged() != 4 || len(fake.sends()) != n+1 {
		t.Fatalf("another package's channel: %v, %d exchanges, %d posts", got, fake.exchanged(), len(fake.sends())-n)
	}
}

// The toast: posted to the channel as given, with the headers WNS reads, and
// a launch string the Windows app's NoticeToasts parses — action, id, link,
// each escaped as Uri.EscapeDataString, the whole XML-escaped.
func TestWNSToast(t *testing.T) {
	client, fake := testWNS(t)
	p := pendingPush{
		id:    `n1&<"x"; y=z`,
		kind:  "notes.note.shared",
		title: `Тэмдэглэл & "төлөвлөгөө" <шинэ>`,
		body:  "Өглөө 9:00; a=b\nдараа нь",
		link:  "/apps/notes?id=42&tab=Шинэ хэсэг",
	}
	if got, err := client.send(context.Background(), channel("live-1"), p); got != wnsSent {
		t.Fatalf("%v %v", got, err)
	}
	sent := fake.sends()[0]
	if sent.host != "wns2-sg2p.notify.windows.com" || sent.uri != "/w/?token=live-1" {
		t.Errorf("posted to %s%s", sent.host, sent.uri)
	}
	fake.mu.Lock()
	issued := fake.issued
	fake.mu.Unlock()
	for k, v := range map[string]string{
		"Authorization": "Bearer " + issued, "X-WNS-Type": "wns/toast", "Content-Type": "text/xml", "X-WNS-TTL": "3600",
	} {
		if got := sent.header.Get(k); got != v {
			t.Errorf("%s = %q, want %q", k, got, v)
		}
	}

	type parsedToast struct {
		Launch string `xml:"launch,attr"`
		Visual struct {
			Binding struct {
				Template string   `xml:"template,attr"`
				Texts    []string `xml:"text"`
			} `xml:"binding"`
		} `xml:"visual"`
	}
	var toast parsedToast
	if err := xml.Unmarshal([]byte(sent.body), &toast); err != nil {
		t.Fatalf("not XML: %v\n%s", err, sent.body)
	}
	wantLaunch := "action=open;id=n1%26%3C%22x%22%3B%20y%3Dz;link=%2Fapps%2Fnotes%3Fid%3D42%26tab%3D%D0%A8%D0%B8%D0%BD%D1%8D%20%D1%85%D1%8D%D1%81%D1%8D%D0%B3"
	if toast.Launch != wantLaunch {
		t.Errorf("launch = %q\nwant     %q", toast.Launch, wantLaunch)
	}
	if b := toast.Visual.Binding; b.Template != "ToastGeneric" || len(b.Texts) != 2 || b.Texts[0] != p.title || b.Texts[1] != p.body {
		t.Errorf("toast = %+v", toast)
	}
	if !strings.HasPrefix(sent.body, `<toast launch="action=open;id=`) {
		t.Errorf("body = %s", sent.body)
	}

	// No link: the key is there, empty, as the app's own notices carry it.
	if got := string(wnsToast(pendingPush{id: "abc-1", title: "t", body: "b"})); !strings.Contains(got, `launch="action=open;id=abc-1;link="`) {
		t.Errorf("no link: %s", got)
	}

	// Too long for WNS: the body is cut, and the toast is still XML.
	long := wnsToast(pendingPush{id: "1", title: "Тэмдэглэл", body: strings.Repeat("Гэрэгэ & <", 1000), link: "/apps/notes"})
	if len(long) > wnsMaxPayload {
		t.Fatalf("toast is %d bytes", len(long))
	}
	var cut parsedToast
	if err := xml.Unmarshal(long, &cut); err != nil || len(cut.Visual.Binding.Texts) != 2 || !strings.HasSuffix(cut.Visual.Binding.Texts[1], "…") {
		t.Fatalf("cut toast: %v %+v", err, cut)
	}
	// A title and a link that fill it alone: the title is cut too, then the
	// link goes; it always fits.
	for _, link := range []string{"/apps/notes", "/apps/" + strings.Repeat("Ш", 2000)} {
		huge := wnsToast(pendingPush{id: "1", title: strings.Repeat("Гарчиг ", 1000), body: strings.Repeat("Бие ", 1000), link: link})
		var got parsedToast
		if len(huge) > wnsMaxPayload || xml.Unmarshal(huge, &got) != nil || !strings.HasSuffix(got.Visual.Binding.Texts[0], "…") {
			t.Fatalf("a huge toast is %d bytes: %.200s", len(huge), huge)
		}
		if keep := len(link) < 100; keep != strings.Contains(got.Launch, "link=%2Fapps") {
			t.Errorf("link kept %v: %.120s", !keep, got.Launch)
		}
	}
}

func TestEscapeDataString(t *testing.T) {
	// What .NET's Uri.EscapeDataString answers for each.
	for in, want := range map[string]string{
		"":                     "",
		"AZaz09-._~":           "AZaz09-._~",
		"a b+c/d?e#f%g":        "a%20b%2Bc%2Fd%3Fe%23f%25g",
		"!*'();:@&=$,[]":       "%21%2A%27%28%29%3B%3A%40%26%3D%24%2C%5B%5D",
		"Өө Үү":                "%D3%A8%D3%A9%20%D2%AE%D2%AF",
		"0b5c6c1e-0000-4000-8": "0b5c6c1e-0000-4000-8",
	} {
		if got := escapeDataString(in); got != want {
			t.Errorf("%q: %q, want %q", in, got, want)
		}
	}
}
