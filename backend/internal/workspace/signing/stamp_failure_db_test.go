/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A failed stamp attempt, asked of a database: the ceremony stays stamping
 * until the attempt that closes it, and is then closed once, with its reason
 * in the row and in the signature log.
 */

package signing

import (
	"context"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// failingStamps is a stamping ceremony whose every attempt will be made to
// fail with cause. fail claims the next attempt, as stamp does, and hands the
// failure to stampFailed; it answers the attempt's number and what the row
// then holds.
type failingStamps struct {
	t       *testing.T
	r       *Rails
	s       *store
	pool    *pgxpool.Pool
	org     string
	signer  string
	session *SignSession
}

func newFailingStamps(t *testing.T, name string) *failingStamps {
	t.Helper()
	r, s, pool := signingRails(t)
	ctx := context.Background()
	org := tenant(t, pool, name)
	signer, etsi := citizen(t, pool, org)
	doc := document(t, s, org, name)
	session, err := s.createSession(ctx, newSession{
		ID: ceremonyID(t), TenantID: org, DocumentID: doc.ID, FileName: name + ".pdf",
		DocumentHash: "sha256:" + name, SignerUserID: signer, SignerEtsi: etsi, SignerName: "Дорж Бат",
	})
	if err != nil {
		t.Fatalf("create the ceremony: %v", err)
	}
	if err := s.beginStamping(ctx, org, session.ID, time.Now().Add(time.Hour)); err != nil {
		t.Fatalf("begin stamping: %v", err)
	}
	return &failingStamps{t: t, r: r, s: s, pool: pool, org: org, signer: signer, session: session}
}

func (f *failingStamps) fail(cause error) (attempt int, state, reason string) {
	f.t.Helper()
	return f.failIn(context.Background(), cause)
}

// failIn is fail with the context the attempt itself ran in, which a timed-out
// attempt has used up.
func (f *failingStamps) failIn(attemptCtx context.Context, cause error) (attempt int, state, reason string) {
	f.t.Helper()
	ctx := context.Background()
	if _, err := f.pool.Exec(ctx,
		`UPDATE workspace.esign_sign_sessions SET stamp_next_at = NOW() - INTERVAL '1 second'
		  WHERE id = $1 AND state = 'stamping'`, f.session.ID); err != nil {
		f.t.Fatal(err)
	}
	attempt, err := f.s.claimStampAttempt(ctx, f.org, f.session.ID, stampRetryBase, stampRetryCap)
	if err != nil || attempt == 0 {
		f.t.Fatalf("the next attempt was not claimed: attempt %d, %v", attempt, err)
	}
	after, err := f.r.stampFailed(attemptCtx, f.org, f.signer, f.session, attempt, cause)
	if err != nil {
		f.t.Fatalf("attempt %d: %v", attempt, err)
	}
	if err := f.pool.QueryRow(ctx,
		`SELECT state, COALESCE(failure_reason, '') FROM workspace.esign_sign_sessions WHERE id = $1`,
		f.session.ID).Scan(&state, &reason); err != nil {
		f.t.Fatal(err)
	}
	if after.State != state {
		f.t.Fatalf("attempt %d answered a ceremony that is %q while the row says %q", attempt, after.State, state)
	}
	return attempt, state, reason
}

// failedLogs counts the signature log's failed lines for the ceremony with detail.
func (f *failingStamps) failedLogs(detail string) int {
	f.t.Helper()
	var n int
	if err := f.pool.QueryRow(context.Background(),
		`SELECT count(*) FROM workspace.esign_signature_logs
		  WHERE session_id = $1 AND action = $2 AND outcome = $3 AND detail = $4`,
		f.session.ID, ActionSign, OutcomeFailed, detail).Scan(&n); err != nil {
		f.t.Fatal(err)
	}
	return n
}

// One panic in the PDF library does not close a ceremony whose signature the
// citizen has already given: it is tried again on the backoff, and closed by
// the attempt numbered stampPanicAttempts.
func TestAStampThatPanicsClosesItsCeremonyOnTheThirdAttempt(t *testing.T) {
	f := newFailingStamps(t, "stamp-panic")

	for want := 1; want < stampPanicAttempts; want++ {
		attempt, state, reason := f.fail(errStampPanicked)
		if attempt != want || state != SessionStamping || reason != "" {
			t.Fatalf("after panicked attempt %d (claimed as %d) the ceremony is %q (%q), want it still stamping",
				want, attempt, state, reason)
		}
	}
	if n := f.failedLogs(reasonStampStateLost); n != 0 {
		t.Fatalf("a ceremony that is still stamping has %d failure lines in the signature log", n)
	}

	attempt, state, reason := f.fail(errStampPanicked)
	if attempt != stampPanicAttempts || state != SessionFailed || reason != reasonStampStateLost {
		t.Fatalf("after panicked attempt %d the ceremony is %q (%q), want it failed as %q",
			attempt, state, reason, reasonStampStateLost)
	}
	if n := f.failedLogs(reasonStampStateLost); n != 1 {
		t.Fatalf("the closed ceremony has %d failure lines in the signature log, want 1", n)
	}
}

// A stamp whose document work keeps running out of time is not retried until
// the stamp window ends: the attempt numbered stampTimeoutAttempts closes the
// ceremony as the window's end would have. That attempt's own context is over
// by then, and the close is written all the same.
func TestAStampThatKeepsTimingOutClosesItsCeremonyOnTheTenthAttempt(t *testing.T) {
	f := newFailingStamps(t, "stamp-slow")

	for want := 1; want < stampTimeoutAttempts; want++ {
		attempt, state, reason := f.fail(errStampTimedOut)
		if attempt != want || state != SessionStamping || reason != "" {
			t.Fatalf("after timed-out attempt %d (claimed as %d) the ceremony is %q (%q), want it still stamping",
				want, attempt, state, reason)
		}
	}
	if n := f.failedLogs(reasonStampUnavailable); n != 0 {
		t.Fatalf("a ceremony that is still stamping has %d failure lines in the signature log", n)
	}

	spent, cancel := context.WithDeadline(context.Background(), time.Now().Add(-time.Second))
	defer cancel()
	attempt, state, reason := f.failIn(spent, errStampTimedOut)
	if attempt != stampTimeoutAttempts || state != SessionFailed || reason != reasonStampUnavailable {
		t.Fatalf("after timed-out attempt %d the ceremony is %q (%q), want it failed as %q",
			attempt, state, reason, reasonStampUnavailable)
	}
	if n := f.failedLogs(reasonStampUnavailable); n != 1 {
		t.Fatalf("the closed ceremony has %d failure lines in the signature log, want 1", n)
	}
}

// An outage the timestamp or revocation service reports itself is not counted
// against that limit: the ceremony keeps its whole stamp window.
func TestAnOutageIsRetriedPastTheTimeoutLimit(t *testing.T) {
	f := newFailingStamps(t, "stamp-outage")

	for want := 1; want <= stampTimeoutAttempts+2; want++ {
		attempt, state, reason := f.fail(errStampOutage)
		if attempt != want || state != SessionStamping || reason != "" {
			t.Fatalf("after attempt %d (claimed as %d) of an outage the ceremony is %q (%q), want it still stamping",
				want, attempt, state, reason)
		}
	}
}

// What cannot come right by retrying still closes the ceremony at once.
func TestAStampWhoseStateIsGoneClosesItsCeremonyAtOnce(t *testing.T) {
	f := newFailingStamps(t, "stamp-gone")

	attempt, state, reason := f.fail(errStampStateGone)
	if attempt != 1 || state != SessionFailed || reason != reasonStampStateLost {
		t.Fatalf("after attempt %d the ceremony is %q (%q), want it failed as %q", attempt, state, reason, reasonStampStateLost)
	}
	if n := f.failedLogs(reasonStampStateLost); n != 1 {
		t.Fatalf("the closed ceremony has %d failure lines in the signature log, want 1", n)
	}
}
