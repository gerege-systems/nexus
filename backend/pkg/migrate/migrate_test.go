package migrate

import (
	"context"
	"io/fs"
	"os"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/apps"
)

// A distribution's module, handed to Run, lands as the owner under the history
// the API's startup pass reads — so the API, which cannot run DDL, finds
// nothing left to do — and the API role cannot rewrite that history.
func TestADistributionModuleIsAppliedByTheMigrateStep(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to a migrated test database to run the migrate tests")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(pool.Close)

	// The id's last segment names the history, as appinstall.versionTable
	// derives it: io.gerege.nexus.sso_clients → goose_db_version_sso_clients.
	const appID = "io.example.distribution_brought"
	const history = "goose_db_version_distribution_brought"
	drop := func() {
		_, _ = pool.Exec(ctx, `DROP TABLE IF EXISTS workspace.distribution_brought`)
		_, _ = pool.Exec(ctx, `DROP TABLE IF EXISTS public.distribution_brought`)
		_, _ = pool.Exec(ctx, `DROP TABLE IF EXISTS public.`+history)
	}
	drop() // a previous failed run must not decide this one
	t.Cleanup(drop)

	opts := Options{
		Dir: "../../db/migrations",
		Modules: map[string]fs.FS{appID: fstest.MapFS{
			"00001_create.sql": &fstest.MapFile{Data: []byte(`-- +goose Up
CREATE TABLE distribution_brought (id uuid PRIMARY KEY);
-- +goose Down
DROP TABLE distribution_brought;
`)},
		}},
	}
	if err := Run(ctx, dsn, opts, "up"); err != nil {
		t.Fatalf("migrate up with a distribution module: %v", err)
	}

	var created, recorded bool
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'distribution_brought')`).Scan(&created); err != nil {
		t.Fatalf("look for the module's table: %v", err)
	}
	if !created {
		t.Fatal("the module's table was not created")
	}
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM public.`+history+` WHERE version_id = 1 AND is_applied)`).Scan(&recorded); err != nil {
		t.Fatalf("read the module's history in public.%s: %v", history, err)
	}
	if !recorded {
		t.Fatalf("public.%s does not record version 1", history)
	}

	// The API role loses every write on the new history, as on every other.
	var hasRole bool
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api')`).Scan(&hasRole); err != nil {
		t.Fatalf("look for the API role: %v", err)
	}
	if hasRole {
		var canWrite bool
		if err := pool.QueryRow(ctx,
			`SELECT has_table_privilege('gerege_nexus_api', $1::varchar(128), 'INSERT,UPDATE,DELETE,TRUNCATE')`,
			"public."+history).Scan(&canWrite); err != nil {
			t.Fatalf("read the API role's privileges on the history: %v", err)
		}
		if canWrite {
			t.Errorf("gerege_nexus_api can still write public.%s", history)
		}
	}

	// A second deploy applies nothing and fails nothing.
	if err := Run(ctx, dsn, opts, "up"); err != nil {
		t.Fatalf("second migrate up: %v", err)
	}
	var rows int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM public.`+history).Scan(&rows); err != nil {
		t.Fatalf("count the module's history: %v", err)
	}
	// goose's version-0 row plus version 1, once.
	if rows != 2 {
		t.Errorf("public.%s has %d rows after two runs, want 2", history, rows)
	}
}

// Two schemas under one id would share one history; the core's own module ids
// are not the distribution's to reuse. The core carries none since 2026-10-25,
// so the loop is empty until a module arrives here again.
func TestAModuleTheCoreCarriesIsRefused(t *testing.T) {
	for id := range apps.Migrations() {
		_, err := moduleSchemas(map[string]fs.FS{id: fstest.MapFS{}})
		if err == nil || !strings.Contains(err.Error(), id) {
			t.Fatalf("moduleSchemas with the core's own id %s = %v, want a refusal naming it", id, err)
		}
	}
	if _, err := moduleSchemas(map[string]fs.FS{"io.example.nil": nil}); err == nil {
		t.Fatal("a module with nil migrations was accepted")
	}
}
