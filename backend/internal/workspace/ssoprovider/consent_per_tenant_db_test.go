/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package ssoprovider

import (
	"context"
	"os"
	"slices"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/dbguard"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/jackc/pgx/v5/pgxpool"
)

// A consent row belongs to the organisation the person acted in when they gave
// it, and row-level security shows only that organisation's rows. It was
// unique per (user, client), so the same person consenting to the same client
// from a second organisation collided with a row it could not see, and the
// consent could never be recorded. 00145 makes it unique per (tenant, user,
// client): one grant per organisation, which is what the policy already said.
func TestAPersonConsentsToOneClientFromTwoOrganisations(t *testing.T) {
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

	first, second := makeTenant(t, pool), makeTenant(t, pool)
	var userID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name)
		 VALUES ('consent2-'||$1||'@example.com', 'x', 'Consent Tester') RETURNING id::text`,
		NewIdentifier(8)).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1::uuid`, userID)
	})
	store := NewStore(pool)
	client, err := store.CreateClient(ctx, &Client{
		WorkspaceID: first, ClientID: "app_twice_" + NewIdentifier(8), ClientName: "Twice",
		ClientType: clientTypeConfidential, RedirectURIs: []string{"https://client.test/cb"},
		GrantTypes: SupportedGrantTypes, Scopes: []string{"openid", "email"},
	}, HashSecret("sec_"+NewIdentifier(48)), userID)
	if err != nil {
		t.Fatalf("create client: %v", err)
	}

	in := func(tenantID string) context.Context {
		return auth.WithUserContext(nexus.WithWorkspaceID(ctx, tenantID),
			auth.UserClaims{UserID: userID, WorkspaceID: tenantID})
	}
	if err := store.SaveConsent(in(first), first, userID, client.ClientID, []string{"openid", "email"}); err != nil {
		t.Fatalf("consent in the first organisation: %v", err)
	}
	if err := store.SaveConsent(in(second), second, userID, client.ClientID, []string{"openid"}); err != nil {
		t.Fatalf("consent in the second organisation: %v", err)
	}
	// Each organisation reads its own grant, not the other's.
	got, err := store.GetConsent(in(second), second, userID, client.ClientID)
	if err != nil || !slices.Equal(got, []string{"openid"}) {
		t.Errorf("the second organisation reads %v, %v", got, err)
	}
	got, err = store.GetConsent(ctx, first, userID, client.ClientID)
	if err != nil || !slices.Equal(got, []string{"openid", "email"}) {
		t.Errorf("the first organisation's grant reads %v, %v", got, err)
	}
}
