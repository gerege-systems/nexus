package server

import (
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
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
