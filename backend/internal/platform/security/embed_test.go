package security

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestTheEmbedLineIsKnownByItsFirstLabel(t *testing.T) {
	for host, want := range map[string]bool{
		"embed.nexus.gerege.net": true, "EMBED.localhost:3000": true,
		"nexus.gerege.net": false, "desktop.nexus.gerege.net": false, "embed": false, "notembed.x.mn": false,
	} {
		if got := IsEmbedHost(host); got != want {
			t.Errorf("IsEmbedHost(%q) = %v, want %v", host, got, want)
		}
	}
}

func TestCookiesOnTheEmbedLineArePartitionedAndNowhereElse(t *testing.T) {
	handler := EmbedCookiesMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.SetCookie(w, &http.Cookie{Name: "session_token", Value: "v", Path: "/", HttpOnly: true, SameSite: http.SameSiteLaxMode})
		w.WriteHeader(http.StatusOK)
	}))

	embedded := httptest.NewRecorder()
	handler.ServeHTTP(embedded, httptest.NewRequest(http.MethodPost, "http://embed.nexus.gerege.net/api/v1/auth/embed/exchange", nil))
	if got, want := embedded.Header().Get("Set-Cookie"), "session_token=v; Path=/; HttpOnly; Secure; SameSite=None; Partitioned"; got != want {
		t.Errorf("embed Set-Cookie = %q, want %q", got, want)
	}

	own := httptest.NewRecorder()
	handler.ServeHTTP(own, httptest.NewRequest(http.MethodPost, "http://nexus.gerege.net/api/v1/auth/login", nil))
	if got := own.Header().Get("Set-Cookie"); got != "session_token=v; Path=/; HttpOnly; SameSite=Lax" {
		t.Errorf("own-origin Set-Cookie changed: %q", got)
	}
}
