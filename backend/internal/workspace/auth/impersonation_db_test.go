/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// seedImpersonation writes a session the way access/recovery.go's
// newImpersonationSession does: same columns, impersonated_by set.
func seedImpersonation(t *testing.T, pool *pgxpool.Pool, userID, tenantID string) string {
	t.Helper()
	token, err := auth.NewSessionToken()
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO workspace.sessions (token_hash, user_id, tenant_id, auth_method, user_agent, ip_address,
		                                 expires_at, impersonated_by)
		 VALUES ($1, $2::uuid, $3::uuid, 'impersonation', 'test', '127.0.0.1', NOW() + interval '30 minutes', $4::uuid)`,
		auth.HashSessionToken(token), userID, tenantID, uuid.NewString()); err != nil {
		t.Fatal(err)
	}
	return token
}

// The widening the audit found: switch-tenant copied the row without
// impersonated_by, so an operator let into one organisation walked into every
// other the person belongs to as the person, with no banner and no mark.
func TestAnImpersonatedSessionCannotSwitchTenant(t *testing.T) {
	pool := openPool(t)
	userID, first := seedMember(t, pool)
	second := seedTenant(t, pool, userID, true)
	store := auth.NewSessionStore(pool, 12*time.Hour)
	ctx := context.Background()
	token := seedImpersonation(t, pool, userID, first)

	if _, _, err := store.SwitchTenant(ctx, token, second); !errors.Is(err, auth.ErrImpersonated) {
		t.Fatalf("err=%v want=%v", err, auth.ErrImpersonated)
	}
	claims, err := store.Resolve(ctx, token)
	if err != nil {
		t.Fatalf("the refused switch cost the session: %v", err)
	}
	if !claims.Impersonated || claims.WorkspaceID != first {
		t.Fatalf("claims=%+v, want impersonated in %s", claims, first)
	}
}

func TestAnImpersonatedSessionCannotWidenItsReadSet(t *testing.T) {
	pool := openPool(t)
	userID, first := seedMember(t, pool)
	second := seedTenant(t, pool, userID, true)
	store := auth.NewSessionStore(pool, 12*time.Hour)
	token := seedImpersonation(t, pool, userID, first)

	if _, err := store.SetActiveTenants(context.Background(), token, []string{second}); !errors.Is(err, auth.ErrImpersonated) {
		t.Fatalf("err=%v want=%v", err, auth.ErrImpersonated)
	}
	claims, err := store.Resolve(context.Background(), token)
	if err != nil {
		t.Fatal(err)
	}
	if len(claims.AllowedWorkspaceIDs) != 0 {
		t.Fatalf("read set widened to %v", claims.AllowedWorkspaceIDs)
	}
}

func deactivate(t *testing.T, pool *pgxpool.Pool, userID, tenantID string) {
	t.Helper()
	if _, err := pool.Exec(context.Background(),
		`UPDATE workspace.memberships SET active = false, deactivated_at = NOW()
		  WHERE user_id = $1 AND tenant_id = $2`, userID, tenantID); err != nil {
		t.Fatal(err)
	}
}

// A deactivated membership stops working on the next request, not at expiry.
func TestADeactivatedMembershipNoLongerResolves(t *testing.T) {
	pool := openPool(t)
	userID, tenantID := seedMember(t, pool)
	store := auth.NewSessionStore(pool, 12*time.Hour)
	ctx := context.Background()
	token, _, err := store.Create(ctx, userID, tenantID, "password", "test", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	deactivate(t, pool, userID, tenantID)
	if _, err := store.Resolve(ctx, token); !errors.Is(err, auth.ErrSessionInvalid) {
		t.Fatalf("err=%v want=%v", err, auth.ErrSessionInvalid)
	}
}

func TestSwitchingIntoADeactivatedMembershipIsRefused(t *testing.T) {
	pool := openPool(t)
	userID, first := seedMember(t, pool)
	second := seedTenant(t, pool, userID, true)
	deactivate(t, pool, userID, second)
	store := auth.NewSessionStore(pool, 12*time.Hour)
	ctx := context.Background()
	token, _, err := store.Create(ctx, userID, first, "password", "test", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := store.SwitchTenant(ctx, token, second); !errors.Is(err, auth.ErrNotAMember) {
		t.Fatalf("err=%v want=%v", err, auth.ErrNotAMember)
	}
}

// The read set is re-checked on every request: an organisation that
// deactivated somebody after they ticked it drops out of what they read.
func TestADeactivatedOrganisationDropsOutOfTheReadSet(t *testing.T) {
	pool := openPool(t)
	userID, first := seedMember(t, pool)
	second := seedTenant(t, pool, userID, true)
	store := auth.NewSessionStore(pool, 12*time.Hour)
	ctx := context.Background()
	token, _, err := store.Create(ctx, userID, first, "password", "test", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.SetActiveTenants(ctx, token, []string{second}); err != nil {
		t.Fatal(err)
	}
	deactivate(t, pool, userID, second)
	claims, err := store.Resolve(ctx, token)
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range claims.AllowedWorkspaceIDs {
		if id == second {
			t.Fatalf("the deactivated organisation is still readable: %v", claims.AllowedWorkspaceIDs)
		}
	}
}

// An operator looking at somebody's account is not that person signing in.
// sign_in_keeps_the_account cancels a scheduled deletion on every new session
// row; before 00241 that included the impersonation session, so opening an
// account from the console silently undid the person's own request to leave
// (or the console's own scheduling of it). The person's own sign-in still
// keeps the account: that half is the trigger's point and is asserted last.
func TestAnImpersonationDoesNotCancelAScheduledDeletion(t *testing.T) {
	pool := openPool(t)
	userID, tenantID := seedMember(t, pool)
	ctx := context.Background()
	scheduled := func() bool {
		t.Helper()
		var on bool
		if err := pool.QueryRow(ctx,
			`SELECT deletion_scheduled_at IS NOT NULL FROM registry.users WHERE id = $1::uuid`, userID).Scan(&on); err != nil {
			t.Fatal(err)
		}
		return on
	}

	if _, err := pool.Exec(ctx, `SELECT registry.schedule_account_deletion($1::uuid)`, userID); err != nil {
		t.Fatal(err)
	}
	if !scheduled() {
		t.Fatal("scheduling did not schedule; the test proves nothing")
	}

	seedImpersonation(t, pool, userID, tenantID)
	if !scheduled() {
		t.Fatal("an operator's impersonation cancelled the person's scheduled deletion")
	}

	store := auth.NewSessionStore(pool, 12*time.Hour)
	if _, _, err := store.Create(ctx, userID, tenantID, "password", "test", "127.0.0.1"); err != nil {
		t.Fatal(err)
	}
	if scheduled() {
		t.Fatal("the person signing in themselves no longer keeps the account")
	}
}
