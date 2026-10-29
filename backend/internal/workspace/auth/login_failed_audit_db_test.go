/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * What a failed sign-in leaves in the audit trail.
 */

package auth

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/memo"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// The login box is where a password lands when somebody types into the wrong
// field. Whatever was typed must not reach workspace.audit_events; an attempt
// against a real account is recorded by that account's id.
func TestAFailedSignInDoesNotRecordWhatWasTyped(t *testing.T) {
	pool := loginTestPool(t)
	audit.UseDatabase(pool)
	t.Cleanup(func() { audit.UseDatabase(nil) })
	ctx := context.Background()

	typed := "typed-secret-" + uuid.NewString()
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(),
			`DELETE FROM workspace.audit_events WHERE action = 'auth.login_failed' AND details::text LIKE '%' || $1 || '%'`, typed)
	})
	if rec := signIn(t, pool, typed, "whatever"); rec.Code != 401 {
		t.Fatalf("an unknown login answered %d", rec.Code)
	}

	userID := lockoutUser(t, pool)
	var email string
	if err := pool.QueryRow(ctx, `SELECT email FROM registry.users WHERE id=$1::uuid`, userID).Scan(&email); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(),
			`DELETE FROM workspace.audit_events WHERE action = 'auth.login_failed' AND details->>'user_id' = $1`, userID)
	})
	if rec := signIn(t, pool, email, typed); rec.Code != 401 {
		t.Fatalf("a wrong password answered %d", rec.Code)
	}

	var leaked int
	if err := pool.QueryRow(ctx,
		`SELECT count(*) FROM workspace.audit_events
		  WHERE action = 'auth.login_failed'
		    AND (details::text LIKE '%' || $1 || '%' OR details::text LIKE '%' || $2 || '%')`,
		typed, email).Scan(&leaked); err != nil {
		t.Fatal(err)
	}
	if leaked != 0 {
		t.Fatalf("%d auth.login_failed rows carry what was typed", leaked)
	}
	var byAccount int
	if err := pool.QueryRow(ctx,
		`SELECT count(*) FROM workspace.audit_events
		  WHERE action = 'auth.login_failed' AND details->>'user_id' = $1`, userID).Scan(&byAccount); err != nil {
		t.Fatal(err)
	}
	if byAccount != 1 {
		t.Fatalf("the attempt against the account wrote %d rows naming it, want 1", byAccount)
	}
}

// loginTestPool and signIn were shared with the legacy eID password tests,
// which moved to internal/workspace/accounts with the code they test.
func loginTestPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	dsn := os.Getenv("AUTH_TEST_DATABASE_URL")
	if dsn == "" {
		dsn = os.Getenv("TEST_DATABASE_URL")
	}
	if dsn == "" {
		t.Skip("neither AUTH_TEST_DATABASE_URL nor TEST_DATABASE_URL is set")
	}
	pool, err := pgxpool.New(context.Background(), dsn)
	if err != nil {
		t.Fatal(err)
	}
	// Registered before any row, so it runs after their cleanups.
	t.Cleanup(pool.Close)
	return pool
}

func signIn(t *testing.T, pool *pgxpool.Pool, login, password string) *httptest.ResponseRecorder {
	t.Helper()
	body := `{"login":"` + login + `","password":"` + password + `"}`
	request := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(body))
	recorder := httptest.NewRecorder()
	New(Deps{
		DB:        pool,
		Sessions:  NewSessionStore(pool, time.Hour),
		Suspended: memo.New[bool](SuspendedTTL),
	}).HandleLogin(recorder, request)
	return recorder
}
