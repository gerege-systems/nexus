/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Background housekeeping for abandoned signing ceremonies.
 */

package signing

import (
	"context"
	"log/slog"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/async"
)

// sweepInterval is how often abandoned ceremonies are closed.
const sweepInterval = 5 * time.Minute

// StartHousekeeping closes signing sessions nobody came back to.
//
// A session holds the document bytes it is signing, so rows left pending
// forever are the module's only unbounded growth. This is a sweep of
// abandonment, not a deadline imposed on a citizen: the horizon is generous
// precisely so it never cuts short somebody who is still unlocking a phone to
// find the notification. eID's own EXPIRED state is what ends a real wait.
//
// It returns when ctx is cancelled, so shutdown does not have to wait a full
// interval.
func (m *Rails) StartHousekeeping(ctx context.Context) {
	async.Go("esign-housekeeping", func() {
		ticker := time.NewTicker(sweepInterval)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				// Bounded so a slow database cannot pile sweeps on top of one
				// another once the interval comes round again.
				sweepCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
				closed, unstamped, err := m.store.expireStaleSessions(sweepCtx)
				cancel()
				if err != nil {
					slog.Warn("esign: could not expire abandoned signing sessions", "error", err)
					continue
				}
				if closed > 0 {
					slog.Info("esign: closed abandoned signing sessions", "count", closed)
				}
				if unstamped > 0 {
					slog.Error("esign: signed ceremonies closed because eID never stamped them within the stamp window",
						"count", unstamped)
				}
				m.retryDueStamps(ctx)
			}
		}
	})
}

// dueStampsPerSweep bounds one sweep's stamp attempts. Each may take up to
// stampWorkTimeout; the rest wait for the next sweep.
const dueStampsPerSweep = 10

// retryDueStamps makes the due stamp attempts nobody is polling for — a
// citizen who approved on their phone and closed the tab still gets eID's
// stamp once the CA is back. Each attempt is claimed exactly as a poll claims
// it, so a poll, another backend slot and this sweep never stamp together.
func (m *Rails) retryDueStamps(ctx context.Context) {
	listCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	due, err := m.store.dueStamps(listCtx, dueStampsPerSweep)
	cancel()
	if err != nil {
		slog.Warn("esign: could not list signatures waiting on their stamp", "error", err)
		return
	}
	for _, d := range due {
		if ctx.Err() != nil {
			return
		}
		session, err := m.store.getSession(ctx, d.TenantID, d.ID)
		if err != nil {
			slog.Warn("esign: could not read a signature waiting on its stamp", "session_id", d.ID, "error", err)
			continue
		}
		if _, err := m.stamp(ctx, d.TenantID, d.SignerUserID, session); err != nil {
			slog.Warn("esign: stamp retry failed", "session_id", d.ID, "error", err)
		}
	}
}
