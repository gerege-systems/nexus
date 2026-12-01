package identity

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// The embed hosts come from their source at each sign-in: a host the source
// names later is accepted with no restart; one it drops is refused; nil reads
// EMBED_HOSTS.
func TestEmbedHostsSource(t *testing.T) {
	t.Cleanup(func() { SetEmbedHosts(nil) })
	raw := `[]`
	SetEmbedHosts(func() string { return raw })
	h := New(Deps{})
	exchange := func(host string) int {
		rec := httptest.NewRecorder()
		h.HandleEmbedExchange(rec, httptest.NewRequest(http.MethodPost, "/api/v1/auth/embed/exchange",
			strings.NewReader(`{"host":"`+host+`","payload":"not.a.token"}`)))
		return rec.Code
	}
	if got := exchange("bank"); got != http.StatusNotFound {
		t.Fatalf("a host the source does not name: %d, want 404", got)
	}
	raw = `[{"id":"bank","kind":"oidc","name":"Bank","issuer":"https://id.bank.example","audience":"nexus"}]`
	if got := exchange("bank"); got != http.StatusUnauthorized {
		t.Fatalf("a host the source names now: %d, want 401 (known, its token refused)", got)
	}
	first := h.embedHosts()["bank"]
	if h.embedHosts()["bank"] != first {
		t.Fatal("an unchanged source parsed again: the host's verifier would be lost")
	}
	if name, ok := h.embedHostName("https://id.bank.example"); !ok || name != "Bank" {
		t.Fatalf("embedHostName = %q, %v", name, ok)
	}
	raw = `[]`
	if got := exchange("bank"); got != http.StatusNotFound {
		t.Fatalf("a host the source dropped: %d, want 404", got)
	}

	SetEmbedHosts(nil)
	t.Setenv("EMBED_HOSTS", `[{"id":"env","kind":"oidc","issuer":"https://id.env.example","audience":"nexus"}]`)
	if _, ok := New(Deps{}).embedHosts()["env"]; !ok {
		t.Fatal("with no source, EMBED_HOSTS is not read")
	}
}
