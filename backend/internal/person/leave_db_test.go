/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/person"
)

// The founder deletes and restores their organisation; nobody else can; an
// account cannot leave an organisation with no admin, and signing in again
// takes an account deletion back.
func TestAFounderAndAPersonLeave(t *testing.T) {
	pool := openPool(t)
	ctx := context.Background()
	store := person.New(pool)
	_, founder := seedPerson(t, pool)
	_, stranger := seedPerson(t, pool)

	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:10]
	var tenantID string
	if err := pool.QueryRow(ctx,
		`SELECT registry.found_organisation($1::uuid, $2, 'Leaving LLC', $3)::text`,
		founder, "leave-"+suffix, "L"+strings.ToUpper(suffix)).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, tenantID)
	})

	if _, err := store.DeleteAccount(ctx, founder); !errors.As(err, new(*person.SoleAdminError)) {
		t.Fatalf("the only admin left their organisation behind: %v", err)
	}
	if _, err := store.DeleteOrganisation(ctx, stranger, tenantID); !errors.Is(err, person.ErrNotFounder) {
		t.Fatalf("a stranger deleted the organisation: %v", err)
	}

	if _, err := store.DeleteOrganisation(ctx, founder, tenantID); err != nil {
		t.Fatalf("the founder could not delete: %v", err)
	}
	if _, err := store.DeleteOrganisation(ctx, founder, tenantID); !errors.Is(err, person.ErrAlreadyScheduled) {
		t.Errorf("deleted twice: %v", err)
	}
	orgs, err := store.FoundedOrganisations(ctx, founder)
	if err != nil || len(orgs) != 1 || orgs[0].DeletionScheduledAt == nil || !orgs[0].Restorable {
		t.Fatalf("founded after deleting: %+v, %v", orgs, err)
	}
	if err := store.RestoreOrganisation(ctx, stranger, tenantID); !errors.Is(err, person.ErrNotFounder) {
		t.Errorf("a stranger restored it: %v", err)
	}
	if err := store.RestoreOrganisation(ctx, founder, tenantID); err != nil {
		t.Fatalf("restore: %v", err)
	}
	var suspended bool
	if err := pool.QueryRow(ctx,
		`SELECT suspended_at IS NOT NULL OR deletion_scheduled_at IS NOT NULL FROM registry.tenants WHERE id = $1::uuid`,
		tenantID).Scan(&suspended); err != nil || suspended {
		t.Errorf("restored organisation still suspended or scheduled: %v %v", suspended, err)
	}

	// An operator's deletion is not the founder's to take back.
	if _, err := pool.Exec(ctx,
		`UPDATE registry.tenants SET deletion_scheduled_at = NOW(), suspended_at = NOW(),
		        suspension_reason = 'scheduled for deletion' WHERE id = $1::uuid`, tenantID); err != nil {
		t.Fatal(err)
	}
	if err := store.RestoreOrganisation(ctx, founder, tenantID); !errors.Is(err, person.ErrNotFounder) {
		t.Errorf("the founder undid an operator's deletion: %v", err)
	}

	// With the organisation on its way out, the account may go; a sign-in
	// takes that back.
	if _, err := store.DeleteAccount(ctx, founder); err != nil {
		t.Fatalf("delete account: %v", err)
	}
	if _, err := pool.Exec(ctx,
		`INSERT INTO workspace.sessions (token_hash, user_id, tenant_id, auth_method, expires_at)
		 VALUES ($1, $2::uuid, $3::uuid, 'password', NOW() + INTERVAL '1 hour')`,
		"leave-"+suffix, founder, tenantID); err != nil {
		t.Fatal(err)
	}
	var scheduled bool
	if err := pool.QueryRow(ctx,
		`SELECT deletion_scheduled_at IS NOT NULL FROM registry.users WHERE id = $1::uuid`, founder).Scan(&scheduled); err != nil || scheduled {
		t.Errorf("signing in did not keep the account: %v %v", scheduled, err)
	}
}
