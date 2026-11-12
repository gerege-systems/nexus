package integration

import (
	"context"
	"testing"
)

// A connect attempt's state expires on the database's clock, the one the
// callback consumes it against. created_at defaults to NOW() in the same
// statement, so an expiry from the same clock is that instant plus
// oauthStateTTL to the microsecond; one computed in this process never is.
func TestAnOAuthStateExpiresOnTheDatabasesClock(t *testing.T) {
	t.Setenv(encryptionKeyEnv, "oauth-clock-test-key")
	t.Setenv("GOOGLE_OAUTH_CLIENT_ID", "client-id")
	t.Setenv("GOOGLE_OAUTH_CLIENT_SECRET", "client-secret")
	resetKeyForTest()

	pool := testPool(t)
	m := NewManager(pool)
	ctx := context.Background()
	tenantID := newTenant(t, pool)
	userID := newUser(t, pool, tenantID)

	created, err := m.Create(ctx, tenantID, SaveRequest{
		Provider: ProviderGoogleDrive, Name: "Archive",
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	authURL, err := m.BeginConnect(ctx, tenantID, userID, created.ID)
	if err != nil {
		t.Fatalf("BeginConnect: %v", err)
	}
	state := stateFromAuthURL(t, authURL)
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(),
			`DELETE FROM workspace.integration_oauth_states WHERE state = $1`, state)
	})

	var exact bool
	if err := pool.QueryRow(ctx,
		`SELECT expires_at = created_at + $2::interval FROM workspace.integration_oauth_states WHERE state = $1`,
		state, oauthStateTTL.String()).Scan(&exact); err != nil {
		t.Fatal(err)
	}
	if !exact {
		t.Error("the expiry is not the row's own created_at plus oauthStateTTL: it came from another clock")
	}
}
