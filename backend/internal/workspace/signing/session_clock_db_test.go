/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package signing

import (
	"context"
	"testing"
	"time"
)

// A ceremony's two horizons — the wait for a signature and the wait for its
// stamp — are lengths added to the database's clock, because both sweeps
// compare expires_at with the database's NOW().
//
// Two clocks cannot be told apart by waiting, so the test asks for what only
// one clock produces: created_at (on the insert) and stamp_next_at (on the
// move to stamping) are the statement's own NOW(), and a horizon taken from
// the same NOW() is that instant plus the length to the microsecond. One
// computed in this process never is.
func TestACeremonyExpiresOnTheDatabasesClock(t *testing.T) {
	s, pool := testStore(t)
	ctx := context.Background()
	mine := tenant(t, pool, "clock")

	session, err := s.createSession(ctx, newSession{
		ID: ceremonyID(t), TenantID: mine, FileName: "clock.pdf", DocumentHash: "sha256:clock",
	})
	if err != nil {
		t.Fatal(err)
	}
	var exact bool
	var stored time.Time
	if err := pool.QueryRow(ctx,
		`SELECT expires_at = created_at + $2::interval, expires_at FROM workspace.esign_sign_sessions WHERE id = $1`,
		session.ID, sessionTTL.String()).Scan(&exact, &stored); err != nil {
		t.Fatal(err)
	}
	if !exact {
		t.Error("the waiting horizon is not the row's own created_at plus sessionTTL: it came from another clock")
	}
	if !session.ExpiresAt.Equal(stored) {
		t.Errorf("createSession reported a horizon of %v, the row holds %v", session.ExpiresAt, stored)
	}

	const window = 24 * time.Hour
	if err := s.beginStamping(ctx, mine, session.ID, window); err != nil {
		t.Fatalf("begin stamping: %v", err)
	}
	if err := pool.QueryRow(ctx,
		`SELECT expires_at = stamp_next_at + $2::interval FROM workspace.esign_sign_sessions WHERE id = $1`,
		session.ID, window.String()).Scan(&exact); err != nil {
		t.Fatal(err)
	}
	if !exact {
		t.Error("the stamping horizon is not the statement's own NOW() plus the window: it came from another clock")
	}
}
