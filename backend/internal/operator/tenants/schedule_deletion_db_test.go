/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
)

// The whole of the deletion rule in one test: one operator schedules it, it is
// thirty days away, and it is reversible until the day it is not.
func TestDeletionIsThirtyDaysAwayAndReversible(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	service := New(op, Deps{DB: pool})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	tenantID, _ := optest.Tenant(t, pool)
	ctx := context.Background()

	if err := service.ScheduleDeletion(ctx, optest.Session(account), tenantID, "customer asked us to"); err != nil {
		t.Fatalf("schedule the deletion: %v", err)
	}
	if err := service.ScheduleDeletion(ctx, optest.Session(account), tenantID, "again"); !errors.Is(err, ErrAlreadyScheduled) {
		t.Fatalf("scheduling twice answered %v", err)
	}

	var scheduled *time.Time
	var suspended bool
	if err := pool.QueryRow(ctx,
		`SELECT deletion_scheduled_at, suspended_at IS NOT NULL FROM registry.tenants WHERE id = $1::uuid`,
		tenantID).Scan(&scheduled, &suspended); err != nil {
		t.Fatalf("read the organisation: %v", err)
	}
	if scheduled == nil {
		t.Fatal("deleting did not schedule the deletion")
	}
	if !suspended {
		t.Fatal("an organisation on its way out is still open for business")
	}
	if until := time.Until(*scheduled); until < DeletionGrace-time.Hour {
		t.Fatalf("the grace period is %v, want about %v", until, DeletionGrace)
	}

	// The sweep leaves it alone until the day comes.
	service.SweepDeletions(ctx)
	var alive bool
	if err := pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE id = $1::uuid)`, tenantID).
		Scan(&alive); err != nil {
		t.Fatalf("look for the organisation: %v", err)
	}
	if !alive {
		t.Fatal("the sweep deleted an organisation whose grace period had not ended")
	}

	// One button puts it back.
	if err := service.CancelDeletion(ctx, optest.Session(account), tenantID, "customer changed their mind"); err != nil {
		t.Fatalf("cancel the deletion: %v", err)
	}
	if err := pool.QueryRow(ctx,
		`SELECT deletion_scheduled_at FROM registry.tenants WHERE id = $1::uuid`, tenantID).Scan(&scheduled); err != nil {
		t.Fatalf("read the organisation: %v", err)
	}
	if scheduled != nil {
		t.Fatal("cancelling did not take the organisation off the list")
	}
}

// Replicas are told after the commit, so the state they re-read is the new one:
// told inside the transaction, they could re-cache the organisation unsuspended.
func TestScheduledDeletionInvalidatesAfterCommit(t *testing.T) {
	pool := optest.Pool(t)
	op := operator.New(pool)
	tenantID, _ := optest.Tenant(t, pool)
	ctx := context.Background()
	var sawSuspended, told bool
	service := New(op, Deps{DB: pool, TenantChanged: func(id string) {
		if id != tenantID {
			return
		}
		told = true
		_ = pool.QueryRow(ctx, `SELECT suspended_at IS NOT NULL FROM registry.tenants WHERE id = $1::uuid`,
			id).Scan(&sawSuspended)
	}})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)

	if err := service.ScheduleDeletion(ctx, optest.Session(account), tenantID, "asked"); err != nil {
		t.Fatal(err)
	}
	if !told || !sawSuspended {
		t.Errorf("told=%v; a replica re-reading at that moment saw suspended=%v", told, sawSuspended)
	}
}
