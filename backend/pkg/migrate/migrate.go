/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The database migration runner, as a package.
 *
 * It lives here rather than only in cmd/migrate for the reason pkg/host does:
 * a distribution carries modules of its own with schemas of their own, and the
 * only process that runs as the database owner is this one. The API's startup
 * pass applies the same schemas, but on a deployment whose API logs in as
 * gerege_nexus_api (00115) it cannot run DDL — a distribution module's new
 * migration failed there with "permission denied", only logged, and the one
 * way to land it was to boot the API as the superuser once. A distribution's
 * own cmd/migrate is now:
 *
 *	func main() {
 *	    migrate.Main(migrate.Options{
 *	        Modules: map[string]fs.FS{developer.ID: developer.Migrations()},
 *	    })
 *	}
 *
 * The platform's own cmd/migrate is the same call with no Modules.
 */

package migrate

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"os"
	"sort"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/lock"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/apps"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/appinstall"
)

// Options is what a caller varies.
type Options struct {
	// Modules is the schema of the caller's own modules, by the app id each
	// registers under (nexus.Register / nexus.Migrations). They are applied
	// after the platform's own and the core's modules, each under
	// public.goose_db_version_<last segment of the id> — the table the API's
	// startup pass reads, so what ran here is not run again there. An id the
	// core already carries is refused rather than applied twice.
	Modules map[string]fs.FS

	// Dir is where the platform migrations are, "db/migrations" when empty.
	// Main sets it from MIGRATIONS_DIR.
	Dir string

	// Table is the history of those migrations, "public.goose_db_version" when
	// empty; an unqualified name is put in public. Main sets it from
	// MIGRATIONS_TABLE.
	Table string
}

// errUsage marks a command the deploy's own contract rejects; Main exits 2 on
// it, as cmd/migrate always has.
var errUsage = errors.New("invalid migration command")

// Main is a whole migrate command: DATABASE_URL, MIGRATIONS_DIR,
// MIGRATIONS_TABLE and the command line are read, Run is called and the
// process exits non-zero on failure.
func Main(opts Options) {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = "postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable"
	}

	command, args := "up", []string(nil)
	if len(os.Args) > 1 {
		command, args = os.Args[1], os.Args[2:]
	}

	// Where the migrations are, and which table records what has run.
	//
	// Both are configurable for one reason: a distribution repository — a
	// product built on this platform with its own tables — has to migrate its
	// own schema, and it cannot do that through this binary while the directory
	// is a constant. The version table matters just as much: goose keeps one
	// row per applied version in one table, so a distribution's 00001 and the
	// platform's 00001 would be the same row. Each history needs its own table.
	//
	//	MIGRATIONS_DIR=db/appstore MIGRATIONS_TABLE=goose_db_version_appstore migrate up
	opts.Dir = os.Getenv("MIGRATIONS_DIR")
	opts.Table = os.Getenv("MIGRATIONS_TABLE")

	if err := Run(context.Background(), dbURL, opts, command, args...); err != nil {
		slog.Error("migration failed", "error", err)
		if errors.Is(err, errUsage) {
			os.Exit(2)
		}
		os.Exit(1)
	}
}

// Run applies command to the database at dbURL: the platform's migrations in
// opts.Dir under opts.Table, and — for `up` on the platform's own history —
// the schema of every module the core carries and of opts.Modules, as the
// owner this runs as. The API role's writes on every migration history are
// revoked afterwards, whether or not the modules succeeded.
func Run(ctx context.Context, dbURL string, opts Options, command string, args ...string) error {
	if err := validateArgs(command, args); err != nil {
		return fmt.Errorf("%w: %w", errUsage, err)
	}

	modules, err := moduleSchemas(opts.Modules)
	if err != nil {
		return err
	}

	migrationsDir := opts.Dir
	if migrationsDir == "" {
		migrationsDir = "db/migrations"
	}
	// Histories are deployment bookkeeping, not tenant data, so an unqualified
	// name is anchored in public. Migration 00080 removes public from the
	// application's search_path; leaving goose to search would either hide the
	// platform history or create a second history in tenant.
	table := strings.TrimSpace(opts.Table)
	if table == "" {
		table = "public.goose_db_version"
	} else if !strings.Contains(table, ".") {
		table = "public." + table
	}

	db, err := sql.Open("pgx", dbURL)
	if err != nil {
		return fmt.Errorf("open the database for migrations: %w", err)
	}
	defer func() { _ = db.Close() }()

	if err := goose.SetDialect("postgres"); err != nil {
		return fmt.Errorf("set the goose dialect: %w", err)
	}
	goose.SetTableName(table)

	// `version` prints the bare number and nothing else, because the deploy
	// reads it: the version recorded before `up` is where `down-to` returns the
	// database when a migration in the rollout fails.
	if command == "version" {
		version, err := goose.GetDBVersionContext(ctx, db)
		if err != nil {
			return fmt.Errorf("read the schema version: %w", err)
		}
		fmt.Println(version)
		return nil
	}

	fmt.Printf("Running goose migration command %q on %s...\n", command, migrationsDir)
	if err := goose.RunContext(ctx, command, db, migrationsDir, args...); err != nil {
		return err
	}
	fmt.Println("Migrations executed successfully!")

	// The modules, after the schema they build on. Only for the platform's own
	// history going up — decided by the history table, not by MIGRATIONS_DIR,
	// which a distribution may point at the core's own directory. A
	// distribution's own history is its own, and a rollback of the platform
	// leaves module schemas alone, the way removing an app does.
	if command == "up" && table == "public.goose_db_version" {
		if err := migrateModules(ctx, dbURL, modules); err != nil {
			// The revoke still runs: a version table this run created must
			// not be left writable by the API until the next deploy.
			if rerr := revokeVersionTableWrites(ctx, db); rerr != nil {
				slog.Error("could not revoke the API role's writes on the migration history", "error", rerr)
			}
			return fmt.Errorf("module migration: %w", err)
		}
	}

	return revokeVersionTableWrites(ctx, db)
}

// moduleSchemas is the core's modules and the caller's, by app id. One id in
// both is a build mistake — two schemas would share one history — and is
// refused before anything is applied.
func moduleSchemas(extra map[string]fs.FS) (map[string]fs.FS, error) {
	modules := apps.Migrations()
	for id, fsys := range extra {
		if _, dup := modules[id]; dup {
			return nil, fmt.Errorf("module %s is already carried by the core", id)
		}
		if fsys == nil {
			return nil, fmt.Errorf("module %s has no migrations", id)
		}
		modules[id] = fsys
	}
	return modules, nil
}

// migrateModules applies the schema of every module in modules, each under
// its own history, as the owner this command runs as.
//
// The API applies the same schemas at startup, and on a deployment whose API
// logs in as gerege_nexus_api (00115) that attempt cannot run DDL: without
// this, a module's tables would never be created there. Run here first, the
// API's pass finds its history complete and runs nothing.
func migrateModules(ctx context.Context, dbURL string, modules map[string]fs.FS) error {
	// A bounded lock wait, as the API's own pass has (appinstall), on a pool
	// of its own: a module's table is written by live traffic, and an ALTER
	// queued behind a long transaction would otherwise hold every writer
	// behind it for as long as that transaction lasts.
	cfg, err := pgx.ParseConfig(dbURL)
	if err != nil {
		return fmt.Errorf("parse the database URL: %w", err)
	}
	if cfg.RuntimeParams == nil {
		cfg.RuntimeParams = map[string]string{}
	}
	cfg.RuntimeParams["lock_timeout"] = "10s"
	db := stdlib.OpenDB(*cfg)
	defer func() { _ = db.Close() }()

	ids := make([]string, 0, len(modules))
	for id := range modules {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	for _, id := range ids {
		table, err := appinstall.VersionTable(id)
		if err != nil {
			return err
		}
		locker, err := lock.NewPostgresSessionLocker()
		if err != nil {
			return fmt.Errorf("prepare the migration lock for %s: %w", id, err)
		}
		provider, err := goose.NewProvider(goose.DialectPostgres, db, modules[id],
			goose.WithTableName(table), goose.WithSessionLocker(locker))
		if err != nil {
			return fmt.Errorf("prepare migrations for %s: %w", id, err)
		}
		results, err := provider.Up(ctx)
		if err != nil {
			return fmt.Errorf("migrate %s: %w", id, err)
		}
		fmt.Printf("module %s: %d migration(s) applied\n", id, len(results))
	}
	return nil
}

// revokeVersionTableWrites takes DML on every goose version table away from the
// API role, after every run.
//
// 00115 revokes it once, but its ALTER DEFAULT PRIVILEGES grants DML on every
// table this owner creates later — including the goose_db_version_<slug> a
// distribution's first run creates. A history the API can rewrite is a history
// an injection can make the next deploy re-run. Repeating the revoke here, as
// the owner, covers every table that exists when a deploy finishes.
func revokeVersionTableWrites(ctx context.Context, db *sql.DB) error {
	_, err := db.ExecContext(ctx, `
		DO $revoke$
		DECLARE
		    v RECORD;
		BEGIN
		    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gerege_nexus_api') THEN
		        RETURN;
		    END IF;
		    FOR v IN
		        SELECT schemaname, tablename FROM pg_tables WHERE tablename LIKE 'goose\_db\_version%'
		    LOOP
		        EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON %I.%I FROM gerege_nexus_api',
		                       v.schemaname, v.tablename);
		    END LOOP;
		END
		$revoke$`)
	if err != nil {
		return fmt.Errorf("revoke the API role's writes on the migration history: %w", err)
	}
	return nil
}

// validateArgs checks the two commands the deploy depends on before a
// connection is opened. Everything else is handed to goose as it always was.
func validateArgs(command string, args []string) error {
	switch command {
	case "version":
		if len(args) != 0 {
			return errors.New("version takes no arguments")
		}
	case "down-to":
		if len(args) != 1 {
			return errors.New("down-to takes exactly one version")
		}
		if v, err := strconv.ParseInt(args[0], 10, 64); err != nil || v < 0 {
			return fmt.Errorf("down-to: %q is not a schema version", args[0])
		}
	}
	return nil
}
