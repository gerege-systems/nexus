/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"context"
	"errors"
	"net/http"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
)

// Two requests opening the same organisation both pass the check CreateTenant
// makes first. The unique constraint decides between them, and the one that
// loses is told the slug is taken (409) — it used to be handed the database's
// own failure as a 500. The duplicate is written directly here, past the
// check, which is where the loser of that race stands.
func TestASlugTakenAfterTheCheckIsAConflict(t *testing.T) {
	pool := optest.Pool(t)
	_, slug := optest.Tenant(t, pool)

	// As the role the console writes as, not the owner the pool logs in as.
	ctx := operator.Scoped(context.Background())
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatalf("begin: %v", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	_, err = insertTenant(ctx, tx, slug, "Second", "", "")
	if !errors.Is(err, ErrSlugTaken) {
		t.Fatalf("a second organisation on the slug answered %v, want ErrSlugTaken", err)
	}
	if status, ok := operator.Refusal(err, refusals...); !ok || status != http.StatusConflict {
		t.Fatalf("the screen answers a taken slug with %d (a refusal: %v), want 409", status, ok)
	}
}
