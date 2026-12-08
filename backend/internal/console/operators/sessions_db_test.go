/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operators

import (
	"context"
	"errors"
	"net/http"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
	"github.com/jackc/pgx/v5/pgxpool"
)

// seedSession writes an open session for operatorID and answers its id.
func seedSession(t *testing.T, pool *pgxpool.Pool, operatorID, token string) string {
	t.Helper()
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO operator.operator_sessions (token_hash, operator_id, user_agent, ip_address, expires_at)
		 VALUES ($1, $2::uuid, 'test-agent', '192.0.2.7', NOW() + INTERVAL '1 hour') RETURNING id::text`,
		secrethash.Hex(token), operatorID).Scan(&id); err != nil {
		t.Fatalf("seed a session: %v", err)
	}
	return id
}

func refusedWith(err error, status int) bool {
	var refused *operator.Refused
	return errors.As(err, &refused) && refused.Status == status
}

// The list is the caller's own open sessions, the current one marked, and
// nothing of anybody else's.
func TestMySessionsAreTheCallersOwn(t *testing.T) {
	pool := optest.Pool(t)
	service, sess := screen(t, pool)
	ctx := context.Background()

	other, _ := optest.Account(t, pool, operator.RoleOperator)
	current := "list-current-" + sess.ID
	currentID := seedSession(t, pool, sess.ID, current)
	secondID := seedSession(t, pool, sess.ID, "list-second-"+sess.ID)
	revokedID := seedSession(t, pool, sess.ID, "list-revoked-"+sess.ID)
	if _, err := pool.Exec(ctx, `UPDATE operator.operator_sessions SET revoked_at = NOW() WHERE id = $1::uuid`, revokedID); err != nil {
		t.Fatal(err)
	}
	othersID := seedSession(t, pool, other.ID, "list-others-"+other.ID)
	sess.Token = current

	sessions, err := service.MySessions(ctx, sess)
	if err != nil {
		t.Fatalf("list the sessions: %v", err)
	}
	seen := map[string]OwnSession{}
	for _, s := range sessions {
		seen[s.ID] = s
	}
	if len(seen) != 2 {
		t.Fatalf("expected the two open sessions, got %+v", sessions)
	}
	if !seen[currentID].Current || seen[secondID].Current {
		t.Errorf("the current session is not the one marked: %+v", sessions)
	}
	if seen[currentID].IPAddress != "192.0.2.7" || seen[currentID].UserAgent != "test-agent" {
		t.Errorf("the session's device is not shown: %+v", seen[currentID])
	}
	if _, ok := seen[revokedID]; ok {
		t.Error("a revoked session is listed")
	}
	if _, ok := seen[othersID]; ok {
		t.Error("another operator's session is listed")
	}
}

// Ending a session by id reaches only the caller's own; somebody else's id
// answers as an unknown one does, and their session keeps working.
func TestRevokingASessionReachesOnlyTheCallersOwn(t *testing.T) {
	pool := optest.Pool(t)
	service, sess := screen(t, pool)
	ctx := context.Background()

	other, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	current := "one-current-" + sess.ID
	currentID := seedSession(t, pool, sess.ID, current)
	mine := "one-mine-" + sess.ID
	mineID := seedSession(t, pool, sess.ID, mine)
	theirs := "one-theirs-" + other.ID
	theirsID := seedSession(t, pool, other.ID, theirs)
	sess.Token = current
	sessions := service.op.Sessions()

	if err := service.RevokeMySession(ctx, sess, theirsID); !refusedWith(err, http.StatusNotFound) {
		t.Fatalf("another operator's session: expected 404, got %v", err)
	}
	if _, err := sessions.Resolve(ctx, theirs); err != nil {
		t.Fatalf("another operator's session was ended: %v", err)
	}
	if err := service.RevokeMySession(ctx, sess, "not-a-uuid"); !refusedWith(err, http.StatusNotFound) {
		t.Fatalf("a malformed id: expected 404, got %v", err)
	}
	if err := service.RevokeMySession(ctx, sess, currentID); !refusedWith(err, http.StatusBadRequest) {
		t.Fatalf("the current session: expected 400, got %v", err)
	}

	if err := service.RevokeMySession(ctx, sess, mineID); err != nil {
		t.Fatalf("end my own session: %v", err)
	}
	if _, err := sessions.Resolve(ctx, mine); !errors.Is(err, operator.ErrSessionInvalid) {
		t.Fatalf("a revoked session still authenticates: %v", err)
	}
	if _, err := sessions.Resolve(ctx, current); err != nil {
		t.Fatalf("the current session was ended: %v", err)
	}
	if err := service.RevokeMySession(ctx, sess, mineID); !refusedWith(err, http.StatusNotFound) {
		t.Fatalf("an already ended session: expected 404, got %v", err)
	}
	if optest.AuditCount(t, pool, sess.ID, "operator.sessions.revoke") != 1 {
		t.Error("ending a session left no audit row")
	}
}

// "Sign out everywhere else" keeps the session it was pressed in, ends the
// caller's others, and does not touch another operator's.
func TestRevokingOtherSessionsKeepsTheCurrentOne(t *testing.T) {
	pool := optest.Pool(t)
	service, sess := screen(t, pool)
	ctx := context.Background()

	other, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	current := "others-current-" + sess.ID
	seedSession(t, pool, sess.ID, current)
	first, second := "others-first-"+sess.ID, "others-second-"+sess.ID
	seedSession(t, pool, sess.ID, first)
	seedSession(t, pool, sess.ID, second)
	theirs := "others-theirs-" + other.ID
	seedSession(t, pool, other.ID, theirs)
	sess.Token = current
	sessions := service.op.Sessions()

	revoked, err := service.RevokeOtherSessions(ctx, sess)
	if err != nil {
		t.Fatalf("end the other sessions: %v", err)
	}
	if revoked != 2 {
		t.Errorf("expected two sessions ended, got %d", revoked)
	}
	for _, token := range []string{first, second} {
		if _, err := sessions.Resolve(ctx, token); !errors.Is(err, operator.ErrSessionInvalid) {
			t.Fatalf("a revoked session still authenticates: %v", err)
		}
	}
	if _, err := sessions.Resolve(ctx, current); err != nil {
		t.Fatalf("the current session was ended: %v", err)
	}
	if _, err := sessions.Resolve(ctx, theirs); err != nil {
		t.Fatalf("another operator's session was ended: %v", err)
	}
	if optest.AuditCount(t, pool, sess.ID, "operator.sessions.revoke_others") != 1 {
		t.Error("ending the other sessions left no audit row")
	}

	// Nothing left to end is still an answer, not an error.
	if revoked, err := service.RevokeOtherSessions(ctx, sess); err != nil || revoked != 0 {
		t.Fatalf("a second run: revoked %d, err %v", revoked, err)
	}
}
