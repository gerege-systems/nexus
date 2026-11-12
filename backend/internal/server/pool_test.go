package server

import (
	"context"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
)

func envOf(values map[string]string) func(string) string {
	return func(name string) string { return values[name] }
}

func TestPoolSettingsDefaults(t *testing.T) {
	got, err := poolSettingsFromEnv(envOf(nil))
	if err != nil {
		t.Fatal(err)
	}
	if got != defaultPoolSettings() {
		t.Fatalf("defaults changed: %+v", got)
	}
	if got.statementTimeout != 15*time.Second || got.idleInTxTimeout != 30*time.Second {
		t.Fatalf("unexpected default timeouts: %+v", got)
	}
}

func TestPoolSettingsFromEnv(t *testing.T) {
	got, err := poolSettingsFromEnv(envOf(map[string]string{
		"DB_MAX_CONNS": "40", "DB_MIN_CONNS": "0",
		"DB_STATEMENT_TIMEOUT": "20s", "DB_IDLE_IN_TX_TIMEOUT": "0",
	}))
	if err != nil {
		t.Fatal(err)
	}
	want := poolSettings{maxConns: 40, minConns: 0, statementTimeout: 20 * time.Second, idleInTxTimeout: 0}
	if got != want {
		t.Fatalf("got %+v, want %+v", got, want)
	}

	cfg, err := pgxpool.ParseConfig("postgres://u:p@localhost:5432/db")
	if err != nil {
		t.Fatal(err)
	}
	got.apply(cfg)
	if cfg.MaxConns != 40 || cfg.ConnConfig.RuntimeParams["statement_timeout"] != "20000" ||
		cfg.ConnConfig.RuntimeParams["idle_in_transaction_session_timeout"] != "0" {
		t.Fatalf("not applied: max=%d params=%v", cfg.MaxConns, cfg.ConnConfig.RuntimeParams)
	}
}

func TestPoolSettingsRejectsNonsense(t *testing.T) {
	for _, env := range []map[string]string{
		{"DB_MAX_CONNS": "0"},
		{"DB_MAX_CONNS": "many"},
		{"DB_MAX_CONNS": "201"},
		{"DB_MIN_CONNS": "-1"},
		{"DB_MAX_CONNS": "4", "DB_MIN_CONNS": "5"},
		{"DB_STATEMENT_TIMEOUT": "15"},
		{"DB_STATEMENT_TIMEOUT": "-1s"},
		{"DB_IDLE_IN_TX_TIMEOUT": "10us"},
	} {
		if _, err := poolSettingsFromEnv(envOf(env)); err == nil {
			t.Errorf("%v was accepted", env)
		}
	}
	if got, err := poolSettingsFromEnv(envOf(map[string]string{"DB_MAX_CONNS": "200"})); err != nil || got.maxConns != 200 {
		t.Errorf("the upper bound itself must be accepted: %+v, %v", got, err)
	}
}

// A statement that queues for a lock gives up before statement_timeout would
// cancel it, on every pooled connection — whatever the environment says about
// the other two timeouts.
func TestPooledConnectionsBoundLockWaits(t *testing.T) {
	if statement := defaultPoolSettings().statementTimeout; poolLockTimeout >= statement {
		t.Fatalf("lock_timeout (%s) must be below the default statement_timeout (%s), or it never fires",
			poolLockTimeout, statement)
	}
	for name, env := range map[string]map[string]string{
		"the defaults":             nil,
		"both timeouts turned off": {"DB_STATEMENT_TIMEOUT": "0", "DB_IDLE_IN_TX_TIMEOUT": "0"},
	} {
		settings, err := poolSettingsFromEnv(envOf(env))
		if err != nil {
			t.Fatal(err)
		}
		cfg, err := pgxpool.ParseConfig("postgres://u:p@localhost:5432/db")
		if err != nil {
			t.Fatal(err)
		}
		settings.apply(cfg)
		if got := cfg.ConnConfig.RuntimeParams["lock_timeout"]; got != "10000" {
			t.Errorf("%s: lock_timeout = %q, want 10000 (milliseconds)", name, got)
		}
	}
}

// The parameter has to be one PostgreSQL accepts at connect time and reads the
// way it was meant: a session that reports ten seconds, not ten thousand.
func TestThePoolsLockTimeoutReachesTheSession(t *testing.T) {
	cfg, err := pgxpool.ParseConfig(testutil.DSN(t))
	if err != nil {
		t.Fatal(err)
	}
	defaultPoolSettings().apply(cfg)
	ctx := context.Background()
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	var lock, statement string
	if err := pool.QueryRow(ctx,
		`SELECT current_setting('lock_timeout'), current_setting('statement_timeout')`).Scan(&lock, &statement); err != nil {
		t.Fatalf("a pooled connection could not be opened with the pool's session defaults: %v", err)
	}
	if lock != "10s" || statement != "15s" {
		t.Fatalf("lock_timeout = %q, statement_timeout = %q; want 10s and 15s", lock, statement)
	}
}
