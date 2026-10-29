package signing

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/hsm"
)

// What an eSign failure may say to a browser: a fixed sentence per refusal,
// and nothing of the error's own text — which quotes the upstream service and
// can carry a civil ID.
func TestHSMErrorsNeverEchoTheUnderlyingText(t *testing.T) {
	const secret = "УБ12345678 upstream stack trace"
	for _, tc := range []struct {
		name    string
		err     error
		signing bool
		code    string
		status  int
	}{
		{"invalid certificate", fmt.Errorf("%w: %s", hsm.ErrCertificateInvalid, secret), false, "CERTIFICATE_INVALID", http.StatusBadRequest},
		{"mismatched certificate", fmt.Errorf("%w: %s", hsm.ErrCertificateMismatch, secret), false, "CERTIFICATE_INVALID", http.StatusBadRequest},
		{"certificate check refused", fmt.Errorf("check: %w: %s", hsm.ErrServiceRejected, secret), false, "CERTIFICATE_INVALID", http.StatusBadRequest},
		{"signature refused", fmt.Errorf("sign: %w: %s", hsm.ErrServiceRejected, secret), true, "HSM_REJECTED", http.StatusBadGateway},
		{"transport failure", errors.New("dial tcp: " + secret), true, "HSM_UNAVAILABLE", http.StatusBadGateway},
		{"transport failure on check", errors.New("i/o timeout " + secret), false, "HSM_UNAVAILABLE", http.StatusBadGateway},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got := hsmError(tc.err, tc.signing)
			if got.Code != tc.code || got.Status != tc.status {
				t.Errorf("got %s/%d, want %s/%d", got.Code, got.Status, tc.code, tc.status)
			}
			if strings.Contains(got.Message, "УБ12345678") || strings.Contains(got.Message, "stack") {
				t.Errorf("the message echoes the error: %q", got.Message)
			}
		})
	}
}
