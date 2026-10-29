/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ssoprovider

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/dbguard"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/jackc/pgx/v5/pgxpool"
)

// A mini app's launch runs behind the session middleware, bound to the
// caller's organisation — where row-level security hides another tenant's
// client and the tenant role holds no grant on the signing keys. The launch
// reads both on the platform path, as the consent prompt does, so a person can
// open an app another organisation registered.
func TestALaunchFindsAnotherTenantsClientAndTheSigningKey(t *testing.T) {
	dsn := os.Getenv("OAUTH_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set OAUTH_TEST_DATABASE_URL to a migrated test database")
	}
	ctx := context.Background()
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	probeCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := guard.Probe(probeCtx, pool); err != nil {
		t.Fatalf("probe: %v", err)
	}
	if !guard.Enabled() {
		t.Skip("the test database carries no row-level security policies")
	}

	owner, caller := makeTenant(t, pool), makeTenant(t, pool)
	var userID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name)
		 VALUES ('launch-'||$1||'@example.com', 'x', 'Launch Tester') RETURNING id::text`,
		NewIdentifier(8)).Scan(&userID); err != nil {
		t.Fatalf("user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1::uuid`, userID)
	})
	if _, err := pool.Exec(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)`, caller, userID); err != nil {
		t.Fatalf("membership: %v", err)
	}

	provider := &SSOProvider{store: NewStore(pool), issuer: testIssuer}
	client, err := provider.store.CreateClient(ctx, &Client{
		WorkspaceID: owner, ClientID: "app_launch_" + NewIdentifier(8), ClientName: "Another Tenant's Mini App",
		ClientType: clientTypePublic, RedirectURIs: []string{"https://client.test/callback"},
		GrantTypes: []string{"authorization_code"}, Scopes: []string{"openid", "profile"},
	}, "", userID)
	if err != nil {
		t.Fatalf("create client: %v", err)
	}

	request := nexus.WithWorkspaceID(ctx, caller)
	claims := auth.UserClaims{UserID: userID, WorkspaceID: caller}
	request = auth.WithUserContext(request, claims)
	token, _, err := provider.MintLaunchToken(request, claims, client.ClientID, []string{"profile"}, true)
	if err != nil || token == "" {
		t.Fatalf("the launch of another tenant's app failed: %v", err)
	}
}
