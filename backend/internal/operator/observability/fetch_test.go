package observability

import (
	"context"
	"net"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

// The monitoring address is typed into the console. Loopback is where the
// monitoring stack actually lives, so it must still work; a redirect elsewhere
// and the metadata address must not.
func TestMonitoringFetchStaysOnTheAddressGiven(t *testing.T) {
	var hitTarget atomic.Bool
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hitTarget.Store(true)
		_, _ = w.Write([]byte(`{"status":"success"}`))
	}))
	defer target.Close()

	t.Run("loopback is allowed", func(t *testing.T) {
		var payload struct {
			Status string `json:"status"`
		}
		if err := getJSON(context.Background(), target.URL, &payload); err != nil || payload.Status != "success" {
			t.Fatalf("a loopback monitoring stack was not read: %v %+v", err, payload)
		}
	})

	t.Run("a redirect is not followed", func(t *testing.T) {
		hitTarget.Store(false)
		redirector := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, target.URL, http.StatusFound)
		}))
		defer redirector.Close()
		if err := getJSON(context.Background(), redirector.URL, &struct{}{}); err == nil {
			t.Fatal("a redirect was treated as an answer")
		}
		if hitTarget.Load() {
			t.Fatal("the redirect was followed")
		}
	})

	t.Run("only absolute http(s) addresses", func(t *testing.T) {
		for _, address := range []string{"file:///etc/passwd", "gopher://127.0.0.1/", "/api/v1/query"} {
			if err := getJSON(context.Background(), address, &struct{}{}); err == nil {
				t.Errorf("%q was fetched", address)
			}
		}
	})

	t.Run("link-local and unspecified addresses are refused", func(t *testing.T) {
		for _, address := range []string{"http://169.254.169.254/latest/meta-data", "http://[fe80::1]/", "http://0.0.0.0:9090/"} {
			if err := getJSON(context.Background(), address, &struct{}{}); err == nil {
				t.Errorf("%q was fetched", address)
			}
		}
		for _, ip := range []string{"127.0.0.1", "10.0.0.5", "172.17.0.1", "::1"} {
			if refusedMonitoringIP(net.ParseIP(ip)) {
				t.Errorf("%s is refused, but a monitoring stack can live there", ip)
			}
		}
	})
}
