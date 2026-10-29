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

// the_door_is_public (00153), asserted as gerege_nexus_public: an
// organisation's door — its slug, name, policy and join form — is readable
// before anybody signs in; a person's own home is not an organisation's door,
// and no other column of registry.tenants is anybody's business.
func TestTheDoorIsPublicAndNothingElse(t *testing.T) {
	pool := registryPool(t)
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	stamp := time.Now().UnixNano()
	org, home := fmt.Sprintf("door-org-%d", stamp), fmt.Sprintf("door-home-%d", stamp)
	var owner string
	if err := tx.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Door Person') RETURNING id::text`,
		fmt.Sprintf("door-%d@example.test", stamp)).Scan(&owner); err != nil {
		t.Fatalf("set up the person: %v", err)
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO registry.tenants (slug, name, kind, join_fields, owner_user_id)
		 VALUES ($1, 'Door Org', 'organisation', '[{"key":"role","label":"Role","type":"text","required":true}]'::jsonb, NULL),
		        ($2, 'Door Home', 'personal', '[]'::jsonb, $3::uuid)`, org, home, owner); err != nil {
		t.Fatalf("set up the tenants: %v", err)
	}

	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_public`); err != nil {
		t.Fatalf("become the public role: %v", err)
	}

	var name, policy, fields string
	if err := tx.QueryRow(ctx,
		`SELECT name, join_policy, join_fields::text FROM registry.tenants WHERE slug = $1`, org).
		Scan(&name, &policy, &fields); err != nil {
		t.Fatalf("the public role cannot read an organisation's door: %v", err)
	}
	if name != "Door Org" || policy != "on_request" || fields == "[]" {
		t.Fatalf("door = %q %q %s", name, policy, fields)
	}

	var homes int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM registry.tenants WHERE slug = $1`, home).Scan(&homes); err != nil {
		t.Fatalf("count homes: %v", err)
	}
	if homes != 0 {
		t.Error("the public role reads a person's home")
	}

	if _, err := tx.Exec(ctx, `SAVEPOINT other_columns`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SELECT created_at FROM registry.tenants WHERE slug = $1`, org); err == nil {
		t.Error("the public role reads a column of registry.tenants it was not granted")
	}
	if _, err := tx.Exec(ctx, `ROLLBACK TO SAVEPOINT other_columns`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `UPDATE registry.tenants SET name = 'x' WHERE slug = $1`, org); err == nil {
		t.Error("the public role may change an organisation")
	}
}
