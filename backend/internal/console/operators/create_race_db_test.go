/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operators

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
)

// Two requests adding the same address both pass the check Create makes
// first. The unique index decides between them, and the one that loses is told
// the address is taken (409) — it used to be handed the database's own failure
// as a 500. The duplicate is written directly here, past the check, which is
// where the loser of that race stands.
func TestAnAddressTakenAfterTheCheckIsAConflict(t *testing.T) {
	pool := optest.Pool(t)
	// As the role the console writes as, not the owner the pool logs in as.
	ctx := operator.Scoped(context.Background())
	email := fmt.Sprintf("race+%d@controlplane.test", time.Now().UnixNano())

	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatalf("begin: %v", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if _, err := insertAccount(ctx, tx, email, "First", string(operator.RoleOperator), "x", ""); err != nil {
		t.Fatalf("write the first account: %v", err)
	}
	// In another case: the index is on lower(email), so this is the same address.
	_, err = insertAccount(ctx, tx, strings.ToUpper(email), "Second", string(operator.RoleOperator), "x", "")
	if !errors.Is(err, operator.ErrOperatorExists) {
		t.Fatalf("a second account on the address answered %v, want ErrOperatorExists", err)
	}

	answer := httptest.NewRecorder()
	operator.Fail(answer, err, "could not add the operator", createRefusals...)
	if answer.Code != http.StatusConflict {
		t.Fatalf("the screen answered %d: %s", answer.Code, answer.Body.String())
	}
	if !strings.Contains(answer.Body.String(), operator.ErrOperatorExists.Error()) {
		t.Fatalf("the answer does not say why: %s", answer.Body.String())
	}
}
