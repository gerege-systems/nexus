/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package migrations_test

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
)

// 00171 on a deployment that already has installations: every app installed
// anywhere stays in the store, with the kind of the place it is installed in,
// and an id the catalogue never saved is passed over rather than failing the
// migration on the foreign key.
//
// The migration has already run on the test database, so its Up section is run
// again inside a transaction, after the table it creates is dropped and the
// installations it reads are in place.
func TestTheLocalStoreKeepsEveryInstalledApp(t *testing.T) {
	source, err := os.ReadFile("00171_local_app_store.sql")
	if err != nil {
		t.Fatal(err)
	}
	pool := migrationsPool(t)
	ctx := context.Background()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	stamp := time.Now().UnixNano()
	org, person, console, both, unsaved, idle :=
		fmt.Sprintf("zz.local.org.%d", stamp), fmt.Sprintf("zz.local.person.%d", stamp),
		fmt.Sprintf("zz.local.console.%d", stamp), fmt.Sprintf("zz.local.both.%d", stamp),
		fmt.Sprintf("zz.local.unsaved.%d", stamp), fmt.Sprintf("zz.local.idle.%d", stamp)
	if _, err := tx.Exec(ctx, `DROP TABLE registry.local_apps`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `INSERT INTO registry.apps (id, slug, name)
		SELECT id, 'zz-' || md5(id), id FROM unnest($1::text[]) id`,
		[]string{org, person, console, both, idle}); err != nil {
		t.Fatal(err)
	}
	var tenant string
	if err := tx.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ($1, 'local') RETURNING id::text`,
		fmt.Sprintf("zz-local-%d", stamp)).Scan(&tenant); err != nil {
		t.Fatal(err)
	}
	for _, setup := range []struct {
		sql  string
		args []any
	}{
		{`INSERT INTO workspace.app_installations (tenant_id, app_id, installed_version) VALUES ($1::uuid, $2, '1.0.0')`, []any{tenant, org}},
		{`INSERT INTO workspace.app_installations (tenant_id, app_id, installed_version) VALUES ($1::uuid, $2, '1.0.0')`, []any{tenant, both}},
		{`INSERT INTO workspace.person_app_installations (user_id, app_id, installed_version) VALUES ($1::uuid, $2, '1.0.0')`, []any{uuid.NewString(), person}},
		{`INSERT INTO operator.console_apps (app_id, installed_version) VALUES ($1, '1.0.0'), ($2, '1.0.0'), ($3, '1.0.0')`, []any{console, both, unsaved}},
	} {
		if _, err := tx.Exec(ctx, setup.sql, setup.args...); err != nil {
			t.Fatalf("%s: %v", setup.sql, err)
		}
	}

	if _, err := tx.Exec(ctx, upSection(string(source))); err != nil {
		t.Fatalf("run 00171 again: %v", err)
	}

	got := map[string]string{}
	rows, err := tx.Query(ctx, `SELECT app_id, kind FROM registry.local_apps WHERE app_id LIKE 'zz.local.%'`)
	if err != nil {
		t.Fatal(err)
	}
	for rows.Next() {
		var id, kind string
		if err := rows.Scan(&id, &kind); err != nil {
			t.Fatal(err)
		}
		got[id] = kind
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	want := map[string]string{org: "organisation", person: "organisation", console: "console", both: "organisation"}
	if len(got) != len(want) {
		t.Errorf("the local store holds %v, want %v", got, want)
	}
	for id, kind := range want {
		if got[id] != kind {
			t.Errorf("%s: kind %q, want %q", id, got[id], kind)
		}
	}
}
