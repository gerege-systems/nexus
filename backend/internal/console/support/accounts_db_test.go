/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package support

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
	"github.com/gerege-systems/nexus/backend/internal/platform/waysin"
)

// Every statement below runs as the console's own role: operator.Scoped binds
// it the way dbguard does (set_config('role', ...), the equivalent of SET LOCAL
// ROLE gerege_nexus_operator), so these tests are what assert migration 00240's
// grants and its two policies, console_unlinks_eid_identities and
// console_unlinks_sso_identities.

type accountWorld struct {
	pool    *pgxpool.Pool
	service *Service
	sess    operator.Session
	userID  string
}

func newAccountWorld(t *testing.T) accountWorld {
	t.Helper()
	pool := optest.Pool(t)
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	tenantID, _ := optest.Tenant(t, pool)
	userID, _ := optest.Person(t, pool, tenantID)
	return accountWorld{pool: pool, service: New(operator.New(pool), Deps{DB: pool}), sess: optest.Session(account), userID: userID}
}

func (w accountWorld) exec(t *testing.T, sql string, args ...any) {
	t.Helper()
	if _, err := w.pool.Exec(context.Background(), sql, args...); err != nil {
		t.Fatalf("set up: %v", err)
	}
}

func (w accountWorld) count(t *testing.T, sql string, args ...any) int {
	t.Helper()
	var n int
	if err := w.pool.QueryRow(context.Background(), sql, args...).Scan(&n); err != nil {
		t.Fatalf("count: %v", err)
	}
	return n
}

func (w accountWorld) openWaysIn(t *testing.T) {
	t.Helper()
	w.exec(t, `INSERT INTO workspace.sessions (user_id, token_hash, expires_at)
	           VALUES ($1::uuid, $2, NOW() + INTERVAL '1 hour')`, w.userID, uuid.NewString())
	w.exec(t, `INSERT INTO registry.device_grants (family_id, user_id, token_hash, auth_method, family_started_at, expires_at)
	           VALUES (gen_random_uuid(), $1::uuid, $2, 'password', NOW(), NOW() + INTERVAL '30 days')`,
		w.userID, fmt.Sprintf("%064d", time.Now().UnixNano()))
}

func TestRevokingSessionsAlsoEndsDeviceGrants(t *testing.T) {
	w := newAccountWorld(t)
	w.openWaysIn(t)
	sessions, grants, err := w.service.RevokeSessions(context.Background(), w.sess, w.userID, "lost phone")
	if err != nil {
		t.Fatalf("revoke: %v", err)
	}
	if sessions != 1 || grants != 1 {
		t.Fatalf("ended %d sessions and %d grants, want 1 and 1", sessions, grants)
	}
}

func TestDeactivateEndsEveryWayInAndActivateUndoesTheSwitch(t *testing.T) {
	w := newAccountWorld(t)
	w.openWaysIn(t)
	ctx := context.Background()
	if err := w.service.Deactivate(ctx, w.sess, w.userID, "compromised"); err != nil {
		t.Fatalf("deactivate: %v", err)
	}
	if n := w.count(t, `SELECT count(*) FROM registry.users WHERE id = $1::uuid AND NOT active`, w.userID); n != 1 {
		t.Fatal("the account is still active")
	}
	if n := w.count(t, `SELECT count(*) FROM workspace.sessions WHERE user_id = $1::uuid AND revoked_at IS NULL`, w.userID); n != 0 {
		t.Errorf("%d sessions still open", n)
	}
	if n := w.count(t, `SELECT count(*) FROM registry.device_grants WHERE user_id = $1::uuid AND revoked_at IS NULL`, w.userID); n != 0 {
		t.Errorf("%d device grants still open", n)
	}
	if err := w.service.Activate(ctx, w.sess, w.userID, "resolved"); err != nil {
		t.Fatalf("activate: %v", err)
	}
	if n := w.count(t, `SELECT count(*) FROM registry.users WHERE id = $1::uuid AND active`, w.userID); n != 1 {
		t.Fatal("the account was not switched back on")
	}
}

func TestResetTwoFactorAndDeletePasskey(t *testing.T) {
	w := newAccountWorld(t)
	ctx := context.Background()
	w.exec(t, `INSERT INTO registry.user_totp (user_id, secret, confirmed_at) VALUES ($1::uuid, 'SECRET', NOW())`, w.userID)
	w.exec(t, `INSERT INTO registry.user_recovery_codes (user_id, code_hash) VALUES ($1::uuid, $2)`, w.userID, uuid.NewString())
	var passkeyID string
	if err := w.pool.QueryRow(ctx,
		`INSERT INTO registry.user_passkeys (user_id, credential_id, credential, name)
		 VALUES ($1::uuid, $2, '{}', 'Laptop') RETURNING id::text`, w.userID, []byte(uuid.NewString())).Scan(&passkeyID); err != nil {
		t.Fatalf("add a passkey: %v", err)
	}

	if err := w.service.ResetTwoFactor(ctx, w.sess, w.userID, "lost authenticator"); err != nil {
		t.Fatalf("reset: %v", err)
	}
	if n := w.count(t, `SELECT (SELECT count(*) FROM registry.user_totp WHERE user_id = $1::uuid)
	                         + (SELECT count(*) FROM registry.user_recovery_codes WHERE user_id = $1::uuid)`, w.userID); n != 0 {
		t.Errorf("%d second-factor rows left", n)
	}

	if err := w.service.DeletePasskey(ctx, w.sess, w.userID, uuid.NewString(), "stale"); !errors.Is(err, ErrPasskeyNotFound) {
		t.Errorf("another passkey id: got %v, want ErrPasskeyNotFound", err)
	}
	if err := w.service.DeletePasskey(ctx, w.sess, w.userID, passkeyID, "lost laptop"); err != nil {
		t.Fatalf("delete the passkey: %v", err)
	}
	if n := w.count(t, `SELECT count(*) FROM registry.user_passkeys WHERE user_id = $1::uuid`, w.userID); n != 0 {
		t.Error("the passkey is still there")
	}
}

func TestUnlinkRefusesTheLastIdentity(t *testing.T) {
	w := newAccountWorld(t)
	ctx := context.Background()
	subject := "sub-" + uuid.NewString()
	w.exec(t, `INSERT INTO registry.user_sso_identities (user_id, issuer, subject) VALUES ($1::uuid, 'https://accounts.google.com', $2)`,
		w.userID, subject)
	w.exec(t, `INSERT INTO registry.user_eid_identities (user_id, civil_id, reg_number, person_etsi, given_name, surname)
	           VALUES ($1::uuid, $2, $2, $2, 'Test', 'Person')`, w.userID, fmt.Sprintf("EID%d", time.Now().UnixNano()))

	if err := w.service.UnlinkIdentity(ctx, w.sess, w.userID, "eid", "", "", "asked to"); err != nil {
		t.Fatalf("unlink e-ID: %v", err)
	}
	err := w.service.UnlinkIdentity(ctx, w.sess, w.userID, "sso", "https://accounts.google.com", subject, "asked to")
	if !errors.Is(err, waysin.ErrLast) {
		t.Fatalf("unlink the last identity: got %v, want ErrLastIdentity", err)
	}
	if n := w.count(t, `SELECT count(*) FROM registry.user_sso_identities WHERE user_id = $1::uuid`, w.userID); n != 1 {
		t.Error("the last identity was removed")
	}
}

func TestScheduleAndCancelAccountDeletion(t *testing.T) {
	w := newAccountWorld(t)
	w.openWaysIn(t)
	ctx := context.Background()
	if err := w.service.CancelAccountDeletion(ctx, w.sess, w.userID, "nothing"); !errors.Is(err, ErrDeletionNotScheduled) {
		t.Errorf("cancel with nothing scheduled: got %v", err)
	}
	if err := w.service.ScheduleAccountDeletion(ctx, w.sess, w.userID, "they asked by letter"); err != nil {
		t.Fatalf("schedule: %v", err)
	}
	if n := w.count(t, `SELECT count(*) FROM registry.users WHERE id = $1::uuid AND deletion_scheduled_at > NOW() + INTERVAL '29 days'`, w.userID); n != 1 {
		t.Fatal("no deletion date was set")
	}
	if n := w.count(t, `SELECT count(*) FROM workspace.sessions WHERE user_id = $1::uuid AND revoked_at IS NULL`, w.userID); n != 0 {
		t.Errorf("%d sessions still open", n)
	}
	if n := w.count(t, `SELECT count(*) FROM registry.device_grants WHERE user_id = $1::uuid AND revoked_at IS NULL`, w.userID); n != 0 {
		t.Errorf("%d device grants still open", n)
	}
	if err := w.service.ScheduleAccountDeletion(ctx, w.sess, w.userID, "again"); !errors.Is(err, ErrDeletionScheduled) {
		t.Errorf("a second schedule: got %v", err)
	}
	if err := w.service.CancelAccountDeletion(ctx, w.sess, w.userID, "changed their mind"); err != nil {
		t.Fatalf("cancel: %v", err)
	}
	if n := w.count(t, `SELECT count(*) FROM registry.users WHERE id = $1::uuid AND deletion_scheduled_at IS NULL`, w.userID); n != 1 {
		t.Fatal("the deletion is still scheduled")
	}
}

// What 00240 opened is no wider than it says: a person's own session still
// schedules only its own deletion, and the console reads none of the secrets in
// the tables it may now delete from.
func TestTheConsoleGrantsStopWhereTheySay(t *testing.T) {
	w := newAccountWorld(t)
	ctx := context.Background()
	w.exec(t, `INSERT INTO registry.user_totp (user_id, secret) VALUES ($1::uuid, 'SECRET')`, w.userID)
	w.openWaysIn(t)

	refused := func(role, actingAs, sql string, args ...any) {
		t.Helper()
		tx, err := w.pool.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		if _, err := tx.Exec(ctx, `SELECT set_config('app.current_user', $1, true)`, actingAs); err != nil {
			t.Fatal(err)
		}
		if _, err := tx.Exec(ctx, "SET LOCAL ROLE "+role); err != nil {
			t.Fatal(err)
		}
		_, err = tx.Exec(ctx, sql, args...)
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || pgErr.Code != "42501" {
			t.Errorf("%s: %s answered %v, want 42501", role, sql, err)
		}
	}

	refused("gerege_nexus_tenant", uuid.NewString(), `SELECT registry.schedule_account_deletion($1::uuid)`, w.userID)
	refused("gerege_nexus_operator", "", `SELECT secret FROM registry.user_totp WHERE user_id = $1::uuid`, w.userID)
	refused("gerege_nexus_operator", "", `SELECT token_hash FROM registry.device_grants WHERE user_id = $1::uuid`, w.userID)
}
