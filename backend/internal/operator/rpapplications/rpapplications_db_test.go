/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package rpapplications

import (
	"context"
	"errors"
	"net/http"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
)

// A decision lands once, as the operator role, with its audit row; the queue
// filters by status.
func TestAnOperatorDecidesAnRPApplicationOnce(t *testing.T) {
	pool := optest.Pool(t)
	service := New(operator.New(pool), pool)
	ctx := context.Background()
	account, _ := optest.Account(t, pool, operator.RoleOperator)
	sess := optest.Session(account)
	tenantID, _ := optest.Tenant(t, pool)
	userID, email := optest.Person(t, pool, tenantID)

	var id string
	if err := pool.QueryRow(ctx, `
		INSERT INTO registry.rp_applications (user_id, org_name, org_register, contact_name, contact_email, purpose)
		VALUES ($1::uuid, 'Жишээ ХХК', '1234567', 'Бат', 'bat@example.mn', 'AUTH') RETURNING id::text`,
		userID).Scan(&id); err != nil {
		t.Fatal(err)
	}

	pending, err := service.List(ctx, "PENDING")
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, a := range pending {
		if a.ID == id {
			found = a.UserEmail == email
		}
	}
	if !found {
		t.Fatal("the new application is not in the pending queue with its author's e-mail")
	}

	if err := service.Decide(ctx, sess, id, "MAYBE", ""); status(err) != http.StatusBadRequest {
		t.Errorf("an unknown decision: %v", err)
	}
	if err := service.Decide(ctx, sess, id, "REJECTED", "  Регистр таарахгүй байна. "); err != nil {
		t.Fatalf("reject: %v", err)
	}
	var state, note string
	var reviewer *string
	if err := pool.QueryRow(ctx,
		`SELECT status, review_note, reviewed_by::text FROM registry.rp_applications WHERE id = $1::uuid`, id).
		Scan(&state, &note, &reviewer); err != nil {
		t.Fatal(err)
	}
	if state != "REJECTED" || note != "Регистр таарахгүй байна." || reviewer == nil || *reviewer != account.ID {
		t.Errorf("after the decision: %s %q %v", state, note, reviewer)
	}
	if n := optest.AuditCount(t, pool, account.ID, "rp_application.decide"); n != 1 {
		t.Errorf("%d audit rows for the decision; want 1", n)
	}

	if err := service.Decide(ctx, sess, id, "APPROVED", ""); status(err) != http.StatusConflict {
		t.Errorf("deciding twice: %v", err)
	}
	if err := service.Decide(ctx, sess, "00000000-0000-0000-0000-000000000000", "APPROVED", ""); status(err) != http.StatusNotFound {
		t.Errorf("an unknown application: %v", err)
	}
	if n := optest.AuditCount(t, pool, account.ID, "rp_application.decide"); n != 1 {
		t.Errorf("a refused decision was audited: %d rows", n)
	}
	if _, err := service.List(ctx, "WHATEVER"); status(err) != http.StatusBadRequest {
		t.Errorf("an unknown status filter: %v", err)
	}
}

func status(err error) int {
	var refused *operator.Refused
	if errors.As(err, &refused) {
		return refused.Status
	}
	return 0
}
