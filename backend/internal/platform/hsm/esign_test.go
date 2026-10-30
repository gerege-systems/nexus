package hsm

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func liveEsign(t *testing.T, handler http.HandlerFunc) *EsignService {
	t.Helper()
	srv := httptest.NewServer(handler)
	t.Cleanup(srv.Close)
	t.Setenv("ESIGN_MOCK_MODE", "false")
	t.Setenv("ESIGN_LOGIN_URL", srv.URL+"/login")
	t.Setenv("ESIGN_SIGN_URL", srv.URL+"/sign")
	return NewEsignService()
}

// The client gives up before the server's write deadline would. The exact
// relation to that deadline is held in pkg/host's timeouts test; this is the
// client actually being built with it.
func TestTheEsignClientIsBoundedBySignTimeout(t *testing.T) {
	if got := NewEsignService().client.Timeout; got != SignTimeout {
		t.Fatalf("client timeout %s, want SignTimeout %s", got, SignTimeout)
	}
}

// An HSM slower than the client's bound is an error returned promptly, not a
// request that outlives the response.
func TestASlowHSMIsAbandonedAtTheClientTimeout(t *testing.T) {
	release := make(chan struct{})
	svc := liveEsign(t, func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-release:
		case <-r.Context().Done():
		}
	})
	defer close(release)
	svc.client.Timeout = 50 * time.Millisecond

	started := time.Now()
	_, err := svc.SignPDF(context.Background(), EsignDocSignRequest{Pdf64: "JVBERi0="})
	if err == nil {
		t.Fatal("a stalled HSM produced a signature")
	}
	if errors.Is(err, ErrServiceRejected) {
		t.Errorf("a timeout was reported as a refusal: %v", err)
	}
	if elapsed := time.Since(started); elapsed > 5*time.Second {
		t.Errorf("the client waited %s for a stalled HSM", elapsed)
	}
}

// The upstream message is logged, never carried in the error a handler might
// render.
func TestAnUpstreamRefusalIsASentinelWithoutItsMessage(t *testing.T) {
	svc := liveEsign(t, func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte(`{"message":"internal detail for УБ12345678"}`))
	})

	_, err := svc.SignPDF(context.Background(), EsignDocSignRequest{Pdf64: "JVBERi0="})
	if !errors.Is(err, ErrServiceRejected) {
		t.Fatalf("got %v, want ErrServiceRejected", err)
	}
	if strings.Contains(err.Error(), "УБ12345678") {
		t.Errorf("the error carries the upstream message: %v", err)
	}

	_, err = svc.CheckCertificate(context.Background(), EsignCertRequest{PhoneNo: "99", CivilID: "X"})
	if !errors.Is(err, ErrServiceRejected) || strings.Contains(err.Error(), "УБ12345678") {
		t.Errorf("certificate check: got %v", err)
	}
}

func TestAnEmptySignedPDFIsARefusal(t *testing.T) {
	svc := liveEsign(t, func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`{"base64pdf":"","message":"secret reason"}`))
	})
	_, err := svc.SignPDF(context.Background(), EsignDocSignRequest{Pdf64: "JVBERi0="})
	if !errors.Is(err, ErrServiceRejected) || strings.Contains(err.Error(), "secret") {
		t.Errorf("got %v", err)
	}
}

// A 5xx is an outage, not a refusal: the certificate check must not tell a
// citizen their certificate is invalid because the HSM is down.
func TestAServerErrorIsNotARefusal(t *testing.T) {
	svc := liveEsign(t, func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = w.Write([]byte(`{"message":"maintenance"}`))
	})
	_, err := svc.CheckCertificate(context.Background(), EsignCertRequest{PhoneNo: "99", CivilID: "X"})
	if err == nil || errors.Is(err, ErrServiceRejected) {
		t.Errorf("a 503 was answered with %v, want a plain failure", err)
	}
}
