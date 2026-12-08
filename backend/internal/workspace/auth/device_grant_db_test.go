/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// A refresh holds no connection while the session is issued, so it completes on
// a pool of one. It used to keep the grant's row lock open on a connection and
// wait for a second: for ever on a pool this size, and on any other as soon as
// as many refreshes arrived together as the pool had connections.
func TestADeviceGrantRefreshHoldsNoConnectionWhileItIssuesTheSession(t *testing.T) {
	pool := openPool(t)
	userID := seedPerson(t, pool)
	ctx := context.Background()
	token, _, err := auth.NewSessionStore(pool, 0).Create(ctx, userID, "", "eid-app", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	signedIn := auth.WithUserContext(ctx, auth.UserClaims{UserID: userID})
	res := call(t, secondFactorHandlers(pool).HandleDeviceGrantIssue, signedIn, token, `{"device_name":"Test iPhone"}`)
	if res.Code != http.StatusCreated {
		t.Fatalf("issue: %d %s", res.Code, res.Body.String())
	}
	grant := decodeGrant(t, res.Body.Bytes()).RefreshToken

	config, err := pgxpool.ParseConfig(testutil.DSN(t))
	if err != nil {
		t.Fatalf("parse the database url: %v", err)
	}
	config.MaxConns = 1
	narrow, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(narrow.Close)

	// Bounded, so that a refresh waiting for a connection that cannot come
	// fails this test rather than hanging the package.
	bounded, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	res = call(t, secondFactorHandlers(narrow).HandleDeviceGrantRefresh, bounded, "", `{"refresh_token":"`+grant+`"}`)
	if res.Code != http.StatusOK {
		t.Fatalf("a refresh on a pool of one connection answered %d: %s", res.Code, res.Body.String())
	}
	if next := decodeGrant(t, res.Body.Bytes()); next.RefreshToken == "" || next.RefreshToken == grant {
		t.Fatalf("the refresh did not hand back a successor: %+v", next)
	}
}

type refreshed struct {
	RefreshToken string `json:"refresh_token"`
	SessionToken string `json:"session_token"`
	Code         string `json:"code"`
}

func decodeGrant(t *testing.T, body []byte) refreshed {
	t.Helper()
	var out refreshed
	if err := json.Unmarshal(body, &out); err != nil {
		t.Fatalf("%v: %s", err, body)
	}
	return out
}

// A phone signed in a minute ago keeps itself signed in: the grant is
// exchanged for a session and its successor, a spent token revokes the whole
// family, and signing out ends it.
func TestADeviceGrantKeepsAPhoneSignedIn(t *testing.T) {
	pool := openPool(t)
	h := secondFactorHandlers(pool)
	userID := seedPerson(t, pool)
	sessions := auth.NewSessionStore(pool, 0)
	ctx := context.Background()
	token, _, err := sessions.Create(ctx, userID, "", "eid-app", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	signedIn := auth.WithUserContext(ctx, auth.UserClaims{UserID: userID})

	res := call(t, h.HandleDeviceGrantIssue, signedIn, token, `{"device_name":"Test iPhone"}`)
	if res.Code != http.StatusCreated {
		t.Fatalf("issue: %d %s", res.Code, res.Body.String())
	}
	first := decodeGrant(t, res.Body.Bytes()).RefreshToken
	if len(first) != 64 {
		t.Fatalf("the refresh token is %q", first)
	}

	refresh := func(token string) *refreshedResult {
		res := call(t, h.HandleDeviceGrantRefresh, ctx, "", `{"refresh_token":"`+token+`"}`)
		return &refreshedResult{code: res.Code, body: decodeGrant(t, res.Body.Bytes()), cookies: len(res.Result().Cookies())}
	}

	second := refresh(first)
	if second.code != http.StatusOK || second.cookies == 0 || second.body.RefreshToken == "" || second.body.RefreshToken == first {
		t.Fatalf("refresh: %+v", second)
	}
	// The body carries the same session as the cookie, for a client without cookies.
	if claims, err := sessions.Resolve(ctx, second.body.SessionToken); err != nil || claims.UserID != userID {
		t.Fatalf("the refresh's session_token is not the session: %v %+v", err, claims)
	}
	var method string
	if err := pool.QueryRow(ctx,
		`SELECT auth_method FROM workspace.sessions WHERE user_id = $1::uuid ORDER BY created_at DESC LIMIT 1`,
		userID).Scan(&method); err != nil || method != auth.DeviceGrantMethod {
		t.Fatalf("the refreshed session records %q (%v), want %q", method, err, auth.DeviceGrantMethod)
	}

	// The successor works once more.
	third := refresh(second.body.RefreshToken)
	if third.code != http.StatusOK {
		t.Fatalf("second refresh: %+v", third)
	}

	// The first token again: two holders of one token. The family goes.
	if replay := refresh(first); replay.code != http.StatusUnauthorized || replay.body.Code != auth.DeviceGrantInvalid {
		t.Fatalf("a spent token was accepted: %+v", replay)
	}
	if after := refresh(third.body.RefreshToken); after.code != http.StatusUnauthorized {
		t.Fatalf("the family survived a replay: %+v", after)
	}

	// A new grant, signed out by the client.
	res = call(t, h.HandleDeviceGrantIssue, signedIn, token, `{}`)
	if res.Code != http.StatusCreated {
		t.Fatalf("issue again: %d %s", res.Code, res.Body.String())
	}
	revoked := decodeGrant(t, res.Body.Bytes()).RefreshToken
	if res := call(t, h.HandleDeviceGrantRevoke, ctx, "", `{"refresh_token":"`+revoked+`"}`); res.Code != http.StatusNoContent {
		t.Fatalf("revoke: %d %s", res.Code, res.Body.String())
	}
	if after := refresh(revoked); after.code != http.StatusUnauthorized {
		t.Fatalf("a revoked grant was accepted: %+v", after)
	}
	// An unknown token is revoked just as quietly.
	if res := call(t, h.HandleDeviceGrantRevoke, ctx, "", `{"refresh_token":"nope"}`); res.Code != http.StatusNoContent {
		t.Fatalf("revoking an unknown token: %d", res.Code)
	}
}

type refreshedResult struct {
	code    int
	body    refreshed
	cookies int
}

// A session that is only a refreshed one, or an old one, cannot mint a grant:
// a stolen grant must not be able to multiply itself.
func TestADeviceGrantNeedsAFreshStrongSignIn(t *testing.T) {
	pool := openPool(t)
	h := secondFactorHandlers(pool)
	userID := seedPerson(t, pool)
	sessions := auth.NewSessionStore(pool, 0)
	ctx := context.Background()
	signedIn := auth.WithUserContext(ctx, auth.UserClaims{UserID: userID})

	device, _, err := sessions.Create(ctx, userID, "", auth.DeviceGrantMethod, "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	if res := call(t, h.HandleDeviceGrantIssue, signedIn, device, `{}`); res.Code != http.StatusForbidden {
		t.Fatalf("a refreshed session minted a grant: %d %s", res.Code, res.Body.String())
	}

	stale, _, err := sessions.Create(ctx, userID, "", "eid-app", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx,
		`UPDATE workspace.sessions SET created_at = NOW() - INTERVAL '1 hour' WHERE token_hash = $1`,
		auth.HashSessionToken(stale)); err != nil {
		t.Fatal(err)
	}
	if res := call(t, h.HandleDeviceGrantIssue, signedIn, stale, `{}`); res.Code != http.StatusForbidden {
		t.Fatalf("an hour-old session minted a grant: %d %s", res.Code, res.Body.String())
	}
}

// Signing out everywhere ends every grant, and an expired one is refused.
func TestADeviceGrantEndsWithEverythingElse(t *testing.T) {
	pool := openPool(t)
	h := secondFactorHandlers(pool)
	userID := seedPerson(t, pool)
	sessions := auth.NewSessionStore(pool, 0)
	ctx := context.Background()
	signedIn := auth.WithUserContext(ctx, auth.UserClaims{UserID: userID})
	token, _, err := sessions.Create(ctx, userID, "", "passkey", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	issue := func() string {
		res := call(t, h.HandleDeviceGrantIssue, signedIn, token, `{}`)
		if res.Code != http.StatusCreated {
			t.Fatalf("issue: %d %s", res.Code, res.Body.String())
		}
		return decodeGrant(t, res.Body.Bytes()).RefreshToken
	}

	expired := issue()
	if _, err := pool.Exec(ctx,
		`UPDATE registry.device_grants SET expires_at = NOW() - INTERVAL '1 minute' WHERE token_hash = $1`,
		auth.HashSessionToken(expired)); err != nil {
		t.Fatal(err)
	}
	if res := call(t, h.HandleDeviceGrantRefresh, ctx, "", `{"refresh_token":"`+expired+`"}`); res.Code != http.StatusUnauthorized {
		t.Fatalf("an expired grant: %d %s", res.Code, res.Body.String())
	}

	live := issue()
	if _, err := sessions.RevokeAllForUser(ctx, userID); err != nil {
		t.Fatal(err)
	}
	if res := call(t, h.HandleDeviceGrantRefresh, ctx, "", `{"refresh_token":"`+live+`"}`); res.Code != http.StatusUnauthorized {
		t.Fatalf("a grant outlived signing out everywhere: %d %s", res.Code, res.Body.String())
	}
}

// Scheduling the account's deletion ends the phone's grant: a silent refresh
// would otherwise insert a session and cancel the deletion the person asked for.
func TestADeviceGrantDoesNotUndoLeaving(t *testing.T) {
	pool := openPool(t)
	h := secondFactorHandlers(pool)
	userID := seedPerson(t, pool)
	sessions := auth.NewSessionStore(pool, 0)
	ctx := context.Background()
	signedIn := auth.WithUserContext(ctx, auth.UserClaims{UserID: userID})
	token, _, err := sessions.Create(ctx, userID, "", "eid-app", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	res := call(t, h.HandleDeviceGrantIssue, signedIn, token, `{}`)
	if res.Code != http.StatusCreated {
		t.Fatalf("issue: %d %s", res.Code, res.Body.String())
	}
	grant := decodeGrant(t, res.Body.Bytes()).RefreshToken

	if _, err := pool.Exec(ctx, `SELECT registry.schedule_account_deletion($1::uuid)`, userID); err != nil {
		t.Fatal(err)
	}
	if res := call(t, h.HandleDeviceGrantRefresh, ctx, "", `{"refresh_token":"`+grant+`"}`); res.Code != http.StatusUnauthorized {
		t.Fatalf("a grant refreshed for somebody leaving: %d %s", res.Code, res.Body.String())
	}
	var scheduled bool
	if err := pool.QueryRow(ctx,
		`SELECT deletion_scheduled_at IS NOT NULL FROM registry.users WHERE id = $1::uuid`, userID).Scan(&scheduled); err != nil || !scheduled {
		t.Fatalf("the deletion was cancelled (%v)", err)
	}
	var revoked bool
	if err := pool.QueryRow(ctx,
		`SELECT bool_and(revoked_at IS NOT NULL) FROM registry.device_grants WHERE user_id = $1::uuid`, userID).Scan(&revoked); err != nil || !revoked {
		t.Fatalf("scheduling the deletion left a grant live (%v)", err)
	}
}

// An account switched off (registry.users.active, the operator console's
// deactivate) gets no new session by any route, loses the ones it has at the
// next request, and cannot refresh a device grant; switched back on, all three
// work again.
func TestAnInactiveAccountCannotSignInOrRefresh(t *testing.T) {
	pool := openPool(t)
	h := secondFactorHandlers(pool)
	userID := seedPerson(t, pool)
	sessions := auth.NewSessionStore(pool, 0)
	ctx := context.Background()
	signedIn := auth.WithUserContext(ctx, auth.UserClaims{UserID: userID})
	token, _, err := sessions.Create(ctx, userID, "", "eid-app", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	res := call(t, h.HandleDeviceGrantIssue, signedIn, token, `{}`)
	if res.Code != http.StatusCreated {
		t.Fatalf("issue: %d %s", res.Code, res.Body.String())
	}
	grant := decodeGrant(t, res.Body.Bytes()).RefreshToken

	setActive := func(active bool) {
		t.Helper()
		if _, err := pool.Exec(ctx, `UPDATE registry.users SET active = $2 WHERE id = $1::uuid`, userID, active); err != nil {
			t.Fatal(err)
		}
	}

	setActive(false)
	if _, err := sessions.Resolve(ctx, token); !errors.Is(err, auth.ErrSessionInvalid) {
		t.Errorf("an inactive account's session still resolves: %v", err)
	}
	if _, _, err := sessions.Create(ctx, userID, "", "password", "test-agent", "127.0.0.1"); !errors.Is(err, auth.ErrAccountInactive) {
		t.Errorf("an inactive account was given a session: %v", err)
	}
	if res := call(t, h.HandleDeviceGrantRefresh, ctx, "", `{"refresh_token":"`+grant+`"}`); res.Code != http.StatusUnauthorized {
		t.Errorf("an inactive account refreshed a device grant: %d %s", res.Code, res.Body.String())
	}

	setActive(true)
	if _, err := sessions.Resolve(ctx, token); err != nil {
		t.Errorf("the session did not come back with the account: %v", err)
	}
	if _, _, err := sessions.Create(ctx, userID, "", "password", "test-agent", "127.0.0.1"); err != nil {
		t.Errorf("an active account was refused a session: %v", err)
	}
	if res := call(t, h.HandleDeviceGrantRefresh, ctx, "", `{"refresh_token":"`+grant+`"}`); res.Code != http.StatusOK {
		t.Errorf("the device grant did not refresh once the account was active: %d %s", res.Code, res.Body.String())
	}
}
