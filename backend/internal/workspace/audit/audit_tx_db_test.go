package audit_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
)

// RecordTx's row is the transaction's: rolled back, it is gone; committed, it
// is on the organisation's chain and the chain verifies; refused, the caller is
// told why. Written as gerege_nexus_tenant bound to the organisation, the way
// dbguard binds a request — from the superuser the test connects as, the
// row-level check on audit_events would not apply.
func TestRecordTxCommitsWithItsTransactionOrNotAtAll(t *testing.T) {
	pool := openPool(t)
	ctx := context.Background()
	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]

	organisation := func(label string) string {
		t.Helper()
		var id string
		if err := pool.QueryRow(ctx,
			`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
			"audittx-"+label+"-"+suffix).Scan(&id); err != nil {
			t.Fatal(err)
		}
		// The tenant cascade is the one DELETE the append-only trigger admits.
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, id) })
		return id
	}
	own, other := organisation("own"), organisation("other")

	// write records one event in a transaction bound to own, for tenantID.
	write := func(tenantID, action string, commit bool) error {
		t.Helper()
		tx, err := pool.Begin(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		if _, err := tx.Exec(ctx, `SET LOCAL ROLE `+dbguard.TenantRole); err != nil {
			t.Fatalf("become the tenant role: %v", err)
		}
		if _, err := tx.Exec(ctx,
			`SELECT set_config('app.current_tenant', $1, true), set_config('app.allowed_tenants', $2, true)`,
			own, "{"+own+"}"); err != nil {
			t.Fatalf("bind: %v", err)
		}
		if err := audit.RecordTx(ctx, tx, tenantID, "someone", action, "unit_test", map[string]any{"k": "v"}); err != nil {
			return err
		}
		if commit {
			return tx.Commit(ctx)
		}
		return nil
	}
	rows := func(action string) int {
		t.Helper()
		var n int
		if err := pool.QueryRow(ctx,
			`SELECT count(*) FROM workspace.audit_events WHERE action = $1 AND chain_seq IS NOT NULL`, action).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}

	rolledBack := "test.audit_tx.rolled_back." + suffix
	if err := write(own, rolledBack, false); err != nil {
		t.Fatalf("RecordTx: %v", err)
	}
	if n := rows(rolledBack); n != 0 {
		t.Fatalf("a rolled-back transaction left %d audit rows", n)
	}

	committed := "test.audit_tx.committed." + suffix
	if err := write(own, committed, true); err != nil {
		t.Fatalf("RecordTx and commit: %v", err)
	}
	if n := rows(committed); n != 1 {
		t.Fatalf("a committed transaction left %d audit rows, want 1", n)
	}
	var breaks int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM workspace.audit_chain_verify($1::uuid)`, own).Scan(&breaks); err != nil {
		t.Fatal(err)
	}
	if breaks != 0 {
		t.Fatalf("the organisation's chain does not verify after RecordTx (%d break)", breaks)
	}

	// Another organisation's trail is not this binding's to write: the error
	// comes back, wrapped, for the caller to roll back on.
	refused := "test.audit_tx.refused." + suffix
	err := write(other, refused, true)
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) || pgErr.Code != "42501" {
		t.Fatalf("writing another organisation's trail: %v, want the row-level refusal (42501)", err)
	}
	if n := rows(refused); n != 0 {
		t.Fatalf("a refused RecordTx left %d audit rows", n)
	}
}
