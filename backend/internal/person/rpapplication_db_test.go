/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * registry.rp_applications (migration 00168): a person files and reads only
 * their own (person_isolation), cannot file one already approved, and cannot
 * flood the queue.
 */

package person_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/person"
)

func TestAPersonSeesOnlyTheirOwnRPApplications(t *testing.T) {
	pool := openPool(t)
	store := person.New(pool)
	ctx := context.Background()
	_, mine := seedPerson(t, pool)
	_, theirs := seedPerson(t, pool)

	filed, err := store.ApplyRP(ctx, mine, goodApplication())
	if err != nil {
		t.Fatal(err)
	}
	if filed.Status != "PENDING" || !strings.HasPrefix(filed.CAApplicationID, "RP-") {
		t.Errorf("a new application reads %+v", filed)
	}
	if _, err := store.ApplyRP(ctx, theirs, goodApplication()); err != nil {
		t.Fatal(err)
	}
	list, err := store.RPApplications(ctx, mine)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].ID != filed.ID {
		t.Errorf("the person's list is %+v; want only their one application", list)
	}

	// And underneath the WHERE: the tenant role bound to the person.
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SELECT set_config('app.current_user', $1, true)`, mine); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_tenant`); err != nil {
		t.Fatal(err)
	}
	var seen int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM registry.rp_applications WHERE user_id IN ($1::uuid, $2::uuid)`, mine, theirs).Scan(&seen); err != nil {
		t.Fatal(err)
	}
	if seen != 1 {
		t.Errorf("person_isolation lets the person see %d rows; want 1", seen)
	}
	for _, refused := range []struct{ sql, want string }{
		// Filing for somebody else.
		{`INSERT INTO registry.rp_applications (user_id, org_name, org_register, contact_name, contact_email, purpose)
		  VALUES ('` + theirs + `', 'x', 'x', 'x', 'x@x.mn', 'AUTH')`, "row-level security"},
		// Filing one already approved.
		{`INSERT INTO registry.rp_applications (user_id, org_name, org_register, contact_name, contact_email, purpose, status)
		  VALUES ('` + mine + `', 'x', 'x', 'x', 'x@x.mn', 'AUTH', 'APPROVED')`, "permission denied"},
		// Approving one already filed.
		{`UPDATE registry.rp_applications SET status = 'APPROVED' WHERE user_id = '` + mine + `'`, "permission denied"},
	} {
		if _, err := tx.Exec(ctx, `SAVEPOINT s`); err != nil {
			t.Fatal(err)
		}
		if _, err := tx.Exec(ctx, refused.sql); err == nil || !strings.Contains(err.Error(), refused.want) {
			t.Errorf("%s\nwant %q, got %v", refused.sql, refused.want, err)
		}
		if _, err := tx.Exec(ctx, `ROLLBACK TO SAVEPOINT s`); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO registry.rp_applications (user_id, org_name, org_register, contact_name, contact_email, purpose)
		 VALUES ($1::uuid, 'x', 'x', 'x', 'x@x.mn', 'SIGN')`, mine); err != nil {
		t.Errorf("the person could not file their own application: %v", err)
	}
}

func TestPendingRPApplicationsAreCapped(t *testing.T) {
	pool := openPool(t)
	store := person.New(pool)
	ctx := context.Background()
	_, userID := seedPerson(t, pool)
	for range person.MaxPendingRPApplications {
		if _, err := store.ApplyRP(ctx, userID, goodApplication()); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := store.ApplyRP(ctx, userID, goodApplication()); !errors.Is(err, person.ErrTooManyRPApplications) {
		t.Fatalf("one past the cap: %v", err)
	}
	// A decided one no longer counts.
	if _, err := pool.Exec(ctx,
		`UPDATE registry.rp_applications SET status = 'REJECTED'
		  WHERE id = (SELECT id FROM registry.rp_applications WHERE user_id = $1::uuid LIMIT 1)`, userID); err != nil {
		t.Fatal(err)
	}
	if _, err := store.ApplyRP(ctx, userID, goodApplication()); err != nil {
		t.Errorf("after a decision: %v", err)
	}
}
