package eid

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// The database store against a migrated database (CI's core-backend job runs
// cmd/migrate up first). Skipped without TEST_DATABASE_URL.
func TestPendingStoreKeepsAndExpiresRecords(t *testing.T) {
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
	store := pendingStore{db: pool}
	id := "pendingstore-test-" + time.Now().Format("150405.000000000")
	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, `DELETE FROM registry.eid_rp_pending WHERE session_id LIKE 'pendingstore-test-%'`)
	})

	if got, err := store.Get(ctx, id); err != nil || got != nil {
		t.Fatalf("an unknown session: %q %v", got, err)
	}
	if err := store.Put(ctx, id, []byte(`{"RPChallenge":"a"}`), time.Now().Add(time.Minute)); err != nil {
		t.Fatal(err)
	}
	if err := store.Put(ctx, id, []byte(`{"RPChallenge":"b"}`), time.Now().Add(time.Minute)); err != nil {
		t.Fatal(err)
	}
	if got, err := store.Get(ctx, id); err != nil || string(got) != `{"RPChallenge": "b"}` {
		t.Fatalf("a rewritten record: %q %v", got, err)
	}
	expired := id + "-old"
	if err := store.Put(ctx, expired, []byte(`{}`), time.Now().Add(-time.Second)); err != nil {
		t.Fatal(err)
	}
	if got, err := store.Get(ctx, expired); err != nil || got != nil {
		t.Fatalf("an expired record was returned: %q %v", got, err)
	}
	SweepPending(ctx, pool)
	var left int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM registry.eid_rp_pending WHERE session_id = $1`, expired).Scan(&left); err != nil || left != 0 {
		t.Fatalf("the sweep left an expired record: %d %v", left, err)
	}
}
