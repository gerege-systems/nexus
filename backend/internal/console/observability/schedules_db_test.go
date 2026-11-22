package observability

import (
	"context"
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
	"github.com/jackc/pgx/v5/pgxpool"
)

// The front page counts the scheduled reports that never ran and the ones that
// failed. This screen is the "which ones" behind that count, so the two in
// trouble have to come first — an operator looking for what is broken should
// not have to page past the healthy ones.
func TestSchedulesPutTheBrokenOnesFirst(t *testing.T) {
	pool := optest.Pool(t)
	service := New(operator.New(pool), Deps{DB: pool})
	tenantID, _ := optest.Tenant(t, pool)
	ctx := context.Background()

	healthy := schedule(t, pool, tenantID, "healthy", "SENT", true)
	failed := schedule(t, pool, tenantID, "failed", "FAILED", true)
	never := schedule(t, pool, tenantID, "never", "", false)

	schedules, err := service.Schedules(ctx)
	if err != nil {
		t.Fatalf("read the schedules: %v", err)
	}

	position := map[string]int{}
	for index, item := range schedules {
		position[item.ID] = index
	}
	for _, id := range []string{healthy, failed, never} {
		if _, listed := position[id]; !listed {
			t.Fatalf("a schedule just written is not in the list of %d", len(schedules))
		}
	}
	if position[never] > position[healthy] || position[failed] > position[healthy] {
		t.Fatalf("the healthy schedule sorts above the broken ones: %v", position)
	}

	for _, item := range schedules {
		if item.ID != failed {
			continue
		}
		if item.TenantName == "" {
			t.Error("a schedule does not name the organisation it belongs to")
		}
		if item.LastStatus != "FAILED" || item.LastRunAt == nil {
			t.Errorf("the failed schedule reads %+v", item)
		}
	}
}

// schedule writes one, either run (with a status) or never run.
func schedule(t *testing.T, pool *pgxpool.Pool, tenantID, name, status string, ran bool) string {
	t.Helper()
	var lastRun *time.Time
	if ran {
		when := time.Now().Add(-time.Hour)
		lastRun = &when
	}
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO workspace.report_schedules
		     (tenant_id, report_key, name, cron, recipients, active, last_run_at, last_status)
		 VALUES ($1::uuid, 'test.report', $2, '0 6 * * *', ARRAY['ops@example.test'], TRUE, $3, $4)
		 RETURNING id::text`,
		tenantID, fmt.Sprintf("%s-%d", name, time.Now().UnixNano()), lastRun, status).Scan(&id); err != nil {
		t.Fatalf("write a schedule: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM workspace.report_schedules WHERE id = $1::uuid`, id)
	})
	return id
}

// The catalogue lists apps in the order the query sorts them, every time: the
// screen should not reshuffle on each refresh.
func TestTheCatalogueKeepsItsOrder(t *testing.T) {
	pool := optest.Pool(t)
	service := New(operator.New(pool), Deps{DB: pool})
	tenantID, _ := optest.Tenant(t, pool)
	// Apps of its own: the core seeds none to count on (migrations 00230/00231 took the baseline's away).
	suffix := fmt.Sprint(time.Now().UnixNano())
	for i := range 3 {
		id := fmt.Sprintf("io.test.catalogue-order-%s-%d", suffix, i)
		if _, err := pool.Exec(context.Background(),
			`INSERT INTO registry.apps (id, slug, name) VALUES ($1, $2, $3)`, id, fmt.Sprintf("order-%s-%d", suffix, i), "Order Probe"); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.apps WHERE id = $1`, id) })
	}
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO workspace.app_installations (tenant_id, app_id, installed_version)
		 SELECT $1::uuid, id, '1.0.0' FROM registry.apps ON CONFLICT DO NOTHING`, tenantID); err != nil {
		t.Fatal(err)
	}
	order := func() (ids []string) {
		for _, app := range service.CatalogStatus(context.Background()).Apps {
			ids = append(ids, app.AppID)
		}
		return ids
	}
	first := order()
	if len(first) < 3 {
		t.Fatalf("want at least three apps installed, have %d", len(first))
	}
	for range 20 {
		if got := order(); !slices.Equal(got, first) {
			t.Fatalf("the catalogue reshuffled: %v then %v", first, got)
		}
	}
}
