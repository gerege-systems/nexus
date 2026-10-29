/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package migrations_test

import (
	"context"
	"fmt"
	"testing"
	"time"
)

// What 00141 did, asserted from the role the console actually uses: sending a
// credential link first retires the person's outstanding ones, and that
// UPDATE ran as gerege_nexus_operator with no privilege to do it, so every
// send failed with 42501.
func TestTheConsoleRetiresTheLinksItReplaces(t *testing.T) {
	pool := registryPool(t)
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	stamp := time.Now().UnixNano()
	var userID string
	if err := tx.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Link Person')
		 RETURNING id::text`, fmt.Sprintf("link-%d@example.test", stamp)).Scan(&userID); err != nil {
		t.Fatalf("set up the person: %v", err)
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO registry.credential_grants (user_id, purpose, token_hash, expires_at)
		 VALUES ($1::uuid, 'invite', $2, NOW() + interval '1 day')`,
		userID, fmt.Sprintf("%064d", stamp)); err != nil {
		t.Fatalf("set up the outstanding link: %v", err)
	}

	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_operator`); err != nil {
		t.Fatalf("become the console role: %v", err)
	}

	// The statement support.go runs, word for word.
	retired, err := tx.Exec(ctx,
		`UPDATE registry.credential_grants SET redeemed_at = NOW()
		  WHERE user_id = $1::uuid AND redeemed_at IS NULL AND expires_at > NOW()`, userID)
	if err != nil {
		t.Fatalf("the console may not retire a person's outstanding links: %v", err)
	}
	if retired.RowsAffected() != 1 {
		t.Fatalf("retired %d links, want the one outstanding", retired.RowsAffected())
	}

	// Only that column: the console never rewrites a token, its purpose or its expiry.
	for _, column := range []string{"token_hash", "purpose", "expires_at", "user_id"} {
		var held bool
		if err := tx.QueryRow(ctx,
			`SELECT has_column_privilege('gerege_nexus_operator', 'registry.credential_grants', $1, 'UPDATE')`,
			column).Scan(&held); err != nil {
			t.Fatalf("read the privilege: %v", err)
		}
		if held {
			t.Errorf("the console may update credential_grants.%s; only redeemed_at was meant", column)
		}
	}
}
