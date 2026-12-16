/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package sign

import (
	"context"
	"log/slog"
	"time"
)

// The certificate choice is answered on the phone, and PIN2 is asked for by
// the poll that sees the answer. The browser's polls were the only ones, so
// PIN2 reached the phone only while the page kept asking: a signer who went
// to e-ID's app on the same phone, or whose browser slowed a background tab,
// waited on the second prompt until they came back to the page. followChoice
// polls from the server too, beside the request that opened the ceremony.

const (
	// followPause is the wait between two of followChoice's polls; each poll
	// already waits at e-ID up to a second (pollV3's timeoutMs).
	followPause = 500 * time.Millisecond
	// followLongest bounds a choice e-ID gave no expiry, or a far one.
	followLongest = 5 * time.Minute
	// advanceWait is how long a poll whose PIN2 request e-ID refused waits
	// for a concurrent poll's save before it fails the ceremony.
	advanceWait = 3 * time.Second
)

// followChoice polls a ceremony from the server until its certificate choice
// is answered and PIN2 asked for (Poll does both), or the ceremony ends, or
// the choice expires. Browser polls go on beside it, as before.
func (u *usecase) followChoice(sessionID, regNo string, until time.Time) {
	deadline := time.Now().Add(followLongest)
	if !until.IsZero() && until.Before(deadline) {
		deadline = until
	}
	ctx, cancel := context.WithDeadline(context.Background(), deadline)
	defer cancel()
	for {
		st, err := u.loadState(ctx, sessionID)
		if err != nil || st.State != "running" || st.Stage != stageCert {
			return
		}
		if _, err := u.Poll(ctx, regNo, sessionID); err != nil {
			if ctx.Err() == nil {
				slog.WarnContext(ctx, "eidsign: following the certificate choice stopped", "session_id", sessionID, "error", err)
			}
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(followPause):
		}
	}
}

// advancedElsewhere is whether another poll has taken the ceremony to PIN2,
// waiting up to advanceWait for its save.
func (u *usecase) advancedElsewhere(ctx context.Context, sessionID string) bool {
	deadline := time.Now().Add(advanceWait)
	for {
		if cur, err := u.loadState(ctx, sessionID); err == nil && cur.Stage == stageSign {
			return true
		}
		if time.Now().After(deadline) {
			return false
		}
		select {
		case <-ctx.Done():
			return false
		case <-time.After(200 * time.Millisecond):
		}
	}
}
