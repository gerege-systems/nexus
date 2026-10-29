/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package directory_test

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/directory"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Deactivating somebody ends their sessions in that organisation at once, and
// only there: the same person's session in another organisation carries on.
func TestDeactivatingAMembershipRevokesItsSessions(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)

	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var userID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x','t') RETURNING id::text`,
		"dirtest-"+suffix+"@example.mn").Scan(&userID); err != nil {
		t.Fatal(err)
	}
	tenants := make([]string, 2)
	memberships := make([]string, 2)
	for i := range tenants {
		if err := pool.QueryRow(ctx,
			`INSERT INTO registry.tenants (name, slug) VALUES ($1,$1) RETURNING id::text`,
			"dirtest-"+suffix+"-"+string(rune('a'+i))).Scan(&tenants[i]); err != nil {
			t.Fatal(err)
		}
		if err := pool.QueryRow(ctx,
			`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1,$2) RETURNING id::text`,
			tenants[i], userID).Scan(&memberships[i]); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() {
		for _, id := range tenants {
			_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, id)
		}
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, userID)
	})

	store := auth.NewSessionStore(pool, 12*time.Hour)
	here, _, err := store.Create(ctx, userID, tenants[0], "password", "test", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	elsewhere, _, err := store.Create(ctx, userID, tenants[1], "password", "test", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}

	// SetActive runs on the request path as dbguard binds it: the tenant role,
	// with the organisation in app.current_tenant. On the superuser pool RLS
	// is bypassed, so a policy that let the UPDATE touch no session would read
	// as success. This pool binds every connection the way dbguard does.
	appPool := tenantPool(t, dsn, tenants[0], userID)
	var visible int
	if err := appPool.QueryRow(ctx,
		`SELECT count(*) FROM workspace.sessions WHERE user_id = $1::uuid`, userID).Scan(&visible); err != nil {
		t.Fatal(err)
	}
	if visible != 1 {
		t.Fatalf("the tenant role sees %d of this person's sessions, want only the one in its organisation: the pool is not bound as the app is", visible)
	}

	changed, err := directory.New(appPool).SetActive(ctx, tenants[0], memberships[0], false)
	if err != nil || !changed {
		t.Fatalf("SetActive changed=%v err=%v", changed, err)
	}

	var revoked bool
	if err := pool.QueryRow(ctx,
		`SELECT revoked_at IS NOT NULL FROM workspace.sessions WHERE token_hash = $1`,
		auth.HashSessionToken(here)).Scan(&revoked); err != nil {
		t.Fatal(err)
	}
	if !revoked {
		t.Error("the session in the organisation that deactivated them is still live")
	}
	if _, err := store.Resolve(ctx, elsewhere); err != nil {
		t.Errorf("the session in the other organisation ended too: %v", err)
	}

	// Reactivating revokes nothing further and reports the change.
	if changed, err := directory.New(appPool).SetActive(ctx, tenants[0], memberships[0], true); err != nil || !changed {
		t.Fatalf("reactivate changed=%v err=%v", changed, err)
	}
}

// tenantPool is a pool whose every connection is bound as dbguard binds a
// request in one organisation (kernel/dbguard bindStatement): role
// gerege_nexus_tenant, app.current_tenant, app.current_user.
func tenantPool(t *testing.T, dsn, tenantID, userID string) *pgxpool.Pool {
	t.Helper()
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	cfg.AfterConnect = func(ctx context.Context, conn *pgx.Conn) error {
		_, err := conn.Exec(ctx, `SELECT set_config('role', 'gerege_nexus_tenant', false), `+
			`set_config('app.current_tenant', $1, false), set_config('app.allowed_tenants', '', false), `+
			`set_config('app.current_user', $2, false)`, tenantID, userID)
		return err
	}
	pool, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

// Audit №32: the roster is capped, so one call cannot pull every membership an
// organisation (or a session across many) holds.
func TestThePeopleListIsCapped(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)

	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var tenantID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.tenants (name, slug) VALUES ($1,$1) RETURNING id::text`,
		"dircap-"+suffix).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	pattern := "dircap-" + suffix + "-%@example.mn"
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id=$1`, tenantID)
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE email LIKE $1`, pattern)
	})
	if _, err := pool.Exec(ctx,
		`WITH u AS (
		    INSERT INTO registry.users (email, password_hash, name)
		    SELECT 'dircap-' || $2::varchar(20) || '-' || g || '@example.mn', 'x', 'n' || g
		      FROM generate_series(1, $3::int) g
		    RETURNING id)
		 INSERT INTO workspace.memberships (tenant_id, user_id) SELECT $1::uuid, id FROM u`,
		tenantID, suffix, nexus.DirectoryPeopleLimit+5); err != nil {
		t.Fatal(err)
	}

	people, err := directory.New(pool).People(ctx, []string{tenantID})
	if err != nil {
		t.Fatal(err)
	}
	if len(people) != nexus.DirectoryPeopleLimit {
		t.Fatalf("People returned %d rows, want the cap %d", len(people), nexus.DirectoryPeopleLimit)
	}
}
