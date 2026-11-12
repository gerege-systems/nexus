/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"errors"
	"strings"
	"testing"
)

// A batch's documents are written by one statement, and this runs it as the
// role production writes as (the tenant role, bound to the acting
// organisation) rather than as the owner the other store tests connect with:
// the statement reads its own rows back (RETURNING), which the owner may do to
// any table and the tenant role only where a grant and a policy allow.
//
// Every document lands at the position it was asked for, and a batch naming a
// document it cannot take is refused by naming the first such one.
func TestABatchKeepsItsOrderAndNamesTheDocumentItCannotTake(t *testing.T) {
	s, pool := testStore(t)
	guarded := guardedStore(t)
	mine := tenant(t, pool, "batch-order")
	theirs := tenant(t, pool, "batch-order-theirs")
	member, _ := citizen(t, pool, mine)
	ctx := actingAs(mine, member, true)

	a, b, c := document(t, s, mine, "first"), document(t, s, mine, "second"), document(t, s, mine, "third")
	stolen := document(t, s, theirs, "theirs")

	asked := []string{c.ID, a.ID, b.ID}
	batch, err := guarded.createBatch(ctx, mine, member, "ordered", "EID", asked)
	if err != nil {
		t.Fatalf("create the batch as the tenant role: %v", err)
	}
	if len(batch.Items) != len(asked) {
		t.Fatalf("the batch holds %d documents, want %d", len(batch.Items), len(asked))
	}
	for i, want := range asked {
		if got := batch.Items[i]; got.DocumentID != want || got.Position != i {
			t.Errorf("position %d holds %s at %d, want %s", i, got.DocumentID, got.Position, want)
		}
	}

	_, err = guarded.createBatch(ctx, mine, member, "borrowed", "EID", []string{a.ID, stolen.ID, b.ID})
	var refused *Error
	if !errors.As(err, &refused) || refused.Code != "INVALID_DOCUMENT" || !strings.Contains(refused.Message, stolen.ID) {
		t.Fatalf("a batch naming another organisation's document answered %v, want INVALID_DOCUMENT naming %s", err, stolen.ID)
	}
	if _, total, err := s.listBatches(context.Background(), mine, 50, 0); err != nil || total != 1 {
		t.Fatalf("the organisation has %d batches (%v), want the one that was accepted", total, err)
	}
}
