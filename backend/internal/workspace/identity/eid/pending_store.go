package eid

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	coreeid "github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/eidrp"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// pendingStore keeps what the relying party sent per eID session in
// registry.eid_rp_pending (migration 00114), so that a sign-in still on
// somebody's phone survives a restart and a second instance: the poll that
// completes it verifies against the record wherever it lands. The table has no
// grant for any role: a signed-in citizen linking an eID runs as the tenant
// role and the console's eID door as the operator role, so reads and writes go
// through the two SECURITY DEFINER functions the migration grants to both.
type pendingStore struct{ db nexus.DB }

// StorePendingIn keeps the eID relying party's per-session records in the
// database. A nil db leaves the client on its in-memory default.
func StorePendingIn(db nexus.DB) coreeid.Option {
	if db == nil {
		return coreeid.WithPendingStore(nil)
	}
	return coreeid.WithPendingStore(pendingStore{db: db})
}

func (p pendingStore) Put(ctx context.Context, sessionID string, record []byte, expiresAt time.Time) error {
	if _, err := p.db.Exec(ctx,
		`SELECT registry.eid_rp_pending_put($1::varchar(64), $2::jsonb, $3::timestamptz)`,
		sessionID, string(record), expiresAt); err != nil {
		return fmt.Errorf("record the eID session: %w", err)
	}
	return nil
}

func (p pendingStore) Get(ctx context.Context, sessionID string) ([]byte, error) {
	var record *string
	if err := p.db.QueryRow(ctx,
		`SELECT registry.eid_rp_pending_get($1::varchar(64))::text`, sessionID).Scan(&record); err != nil {
		return nil, fmt.Errorf("read the eID session record: %w", err)
	}
	if record == nil {
		return nil, nil
	}
	return []byte(*record), nil
}

// SweepPending removes records past their time. Nothing reads an expired one,
// so this only keeps the table small; it runs beside the binding sweep.
func SweepPending(ctx context.Context, db nexus.DB) {
	if db == nil {
		return
	}
	if _, err := db.Exec(ctx, `DELETE FROM registry.eid_rp_pending WHERE expires_at < NOW()`); err != nil {
		slog.Warn("could not sweep expired eID session records", "error", err)
	}
}
