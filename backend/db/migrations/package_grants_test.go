/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package migrations_test

import (
	"context"
	"testing"
)

// What 00162 lets the console do with a package: approve a held major update
// and retry a failed version — and nothing the API or the runner owns.
func TestTheConsoleDecidesTwoThingsAboutAPackage(t *testing.T) {
	pool := registryPool(t)
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `INSERT INTO operator.packages (app_id, slug, desired_version, desired_manifest)
		VALUES ('mn.grant.probe', 'grant-probe', '2.0.0', '{}')`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE gerege_nexus_operator`); err != nil {
		t.Fatal(err)
	}
	for _, allowed := range []string{
		`UPDATE operator.packages SET approved_version = desired_version WHERE app_id = 'mn.grant.probe'`,
		`UPDATE operator.packages SET failed_version = '' WHERE app_id = 'mn.grant.probe'`,
	} {
		if denied(t, tx, allowed) {
			t.Errorf("the console may not: %s", allowed)
		}
	}
	for _, refused := range []string{
		`UPDATE operator.packages SET status = 'RUNNING' WHERE app_id = 'mn.grant.probe'`,
		`UPDATE operator.packages SET endpoint = 'http://elsewhere' WHERE app_id = 'mn.grant.probe'`,
		`UPDATE operator.packages SET desired_manifest = '{}' WHERE app_id = 'mn.grant.probe'`,
		`DELETE FROM operator.packages WHERE app_id = 'mn.grant.probe'`,
	} {
		if !denied(t, tx, refused) {
			t.Errorf("the console may: %s", refused)
		}
	}
}
