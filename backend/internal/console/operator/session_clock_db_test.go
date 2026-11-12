package operator

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
)

// A console session's expiry is SessionTTL added to the database's clock,
// because Resolve compares it with the database's NOW(). created_at defaults
// to NOW() in the same transaction, so an expiry from the same clock is that
// instant plus the lifetime to the microsecond; one computed in this process
// never is. The sign-in's answer carries the instant the row holds.
func TestAnOperatorSessionExpiresOnTheDatabasesClock(t *testing.T) {
	pool := openPool(t)
	service := New(pool)
	operator, secret := newOperator(t, pool, RoleOperator)

	recorder := signIn(t, service, operator.Email, "correct horse battery", codeAt(t, secret, time.Now()))
	if recorder.Code != http.StatusOK {
		t.Fatalf("sign-in answered %d: %s", recorder.Code, recorder.Body.String())
	}
	token := sessionCookie(t, recorder)
	var answer struct {
		ExpiresAt time.Time `json:"expires_at"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &answer); err != nil {
		t.Fatalf("sign-in answered %s (%v)", recorder.Body.String(), err)
	}

	var exact bool
	var stored time.Time
	if err := pool.QueryRow(context.Background(),
		`SELECT expires_at = created_at + $2::interval, expires_at FROM operator.operator_sessions WHERE token_hash = $1`,
		secrethash.Hex(token), SessionTTL.String()).Scan(&exact, &stored); err != nil {
		t.Fatal(err)
	}
	if !exact {
		t.Error("the expiry is not the row's own created_at plus the lifetime: it came from another clock")
	}
	if !answer.ExpiresAt.Equal(stored) {
		t.Errorf("the sign-in says the session expires at %v, the row holds %v", answer.ExpiresAt, stored)
	}
}
