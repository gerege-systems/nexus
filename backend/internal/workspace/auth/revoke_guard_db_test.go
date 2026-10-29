/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * "Sign out everywhere" and a password change are asked from a request bound
 * to one organisation, and dbguard binds that request's connection to it: row
 * level security then hides every session and OAuth2 token the same person
 * holds in their other organisations. These run on a guarded pool, with the
 * request's context, so that revoking on the tenant path — which reports
 * success and leaves those rows alive — fails here instead of in production.
 */

package auth_test

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/dbguard"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/ssoprovider"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/jackc/pgx/v5/pgxpool"
)

func openGuardedPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatalf("parse dsn: %v", err)
	}
	guard := &dbguard.Guard{}
	guard.Install(cfg)
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatalf("connect: %v", err)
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
	return pool
}

func TestRevokingForAPersonReachesTheirOtherOrganisations(t *testing.T) {
	for _, tc := range []struct {
		name   string
		revoke func(ctx context.Context, store *auth.SessionStore, userID, keepHash string) error
	}{
		{"sign out everywhere", func(ctx context.Context, store *auth.SessionStore, userID, _ string) error {
			_, err := store.RevokeAllForUser(ctx, userID)
			return err
		}},
		{"password change", func(ctx context.Context, store *auth.SessionStore, userID, keepHash string) error {
			_, err := store.RevokeOthersForUser(ctx, userID, keepHash)
			return err
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			pool := openGuardedPool(t)
			// Seeded on the platform path (no workspace in the context), each row
			// under the organisation it really belongs to.
			seed := context.Background()
			userID, here := seedMember(t, pool)
			_, elsewhere := seedMember(t, pool)
			if _, err := pool.Exec(seed,
				`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1,$2)`, elsewhere, userID); err != nil {
				t.Fatal(err)
			}

			store := auth.NewSessionStore(pool, 12*time.Hour)
			current, _, err := store.Create(seed, userID, here, "password", "test", "127.0.0.1")
			if err != nil {
				t.Fatal(err)
			}
			away, _, err := store.Create(seed, userID, elsewhere, "password", "test", "127.0.0.1")
			if err != nil {
				t.Fatal(err)
			}

			oauth := ssoprovider.NewStore(pool)
			client, err := oauth.CreateClient(seed, &ssoprovider.Client{
				WorkspaceID: elsewhere, ClientID: "app_rv_" + ssoprovider.NewIdentifier(8), ClientName: "Revoke test",
				ClientType: "confidential", RedirectURIs: []string{"https://client.test/cb"},
				GrantTypes: ssoprovider.SupportedGrantTypes, Scopes: []string{"openid", "offline_access"},
			}, ssoprovider.HashSecret("sec_"+ssoprovider.NewIdentifier(16)), userID)
			if err != nil {
				t.Fatalf("create client: %v", err)
			}
			token, err := oauth.SaveToken(seed, &ssoprovider.Token{
				TokenHash: ssoprovider.HashSecret(ssoprovider.NewIdentifier(32)), TokenType: "refresh",
				ClientID: client.ClientID, TenantID: elsewhere, UserID: &userID,
				Scopes: []string{"openid", "offline_access"}, ExpiresAt: time.Now().Add(24 * time.Hour),
			})
			if err != nil {
				t.Fatalf("save token: %v", err)
			}

			// The request, as the session middleware leaves it: bound to here.
			request := nexus.WithWorkspaceID(context.Background(), here)
			request = auth.WithUserContext(request, auth.UserClaims{UserID: userID, WorkspaceID: here})
			if err := tc.revoke(request, store, userID, auth.HashSessionToken(current)); err != nil {
				t.Fatalf("revoke: %v", err)
			}

			var sessionGone, tokenGone bool
			if err := pool.QueryRow(seed,
				`SELECT revoked_at IS NOT NULL FROM workspace.sessions WHERE token_hash = $1`,
				auth.HashSessionToken(away)).Scan(&sessionGone); err != nil {
				t.Fatal(err)
			}
			if err := pool.QueryRow(seed,
				`SELECT revoked_at IS NOT NULL FROM workspace.oauth2_tokens WHERE id = $1`, token.ID).Scan(&tokenGone); err != nil {
				t.Fatal(err)
			}
			if !sessionGone {
				t.Error("the session in the person's other organisation survived")
			}
			if !tokenGone {
				t.Error("the refresh token issued in the person's other organisation survived")
			}
		})
	}
}
