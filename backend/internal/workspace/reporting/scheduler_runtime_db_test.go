package reporting

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

type plainReport struct{ fixture }

func (plainReport) Params() []ParamSpec { return nil }

type recordingDeliverer struct{ sent int }

func (d *recordingDeliverer) Deliver(context.Context, []string, string, string, string, []byte) error {
	d.sent++
	return nil
}

// A schedule is a standing instruction to send an organisation's numbers out.
// Each run checks again what was true when it was written: the relay as it is
// now (not as it was at boot), the report's app still installed, and the person
// who set it up still a member of the organisation.
func TestAScheduledRunChecksAgainAtRunTime(t *testing.T) {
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
	t.Cleanup(resetForTest)
	resetForTest()
	report := plainReport{fixture{key: "sched.runtime", app: "app.sched"}}
	Register(report)

	suffix := strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	var tenantID, userID string
	if err := pool.QueryRow(ctx, `INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"sched-"+suffix).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, tenantID)
	})
	if err := pool.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x','s') RETURNING id::text`,
		"sched-"+suffix+"@example.mn").Scan(&userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1::uuid`, userID)
	})
	if _, err := pool.Exec(ctx, `INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)`, tenantID, userID); err != nil {
		t.Fatal(err)
	}

	installed := true
	nexus.Provide[nexus.InstalledApps](func(context.Context, string) (map[string]bool, error) {
		return map[string]bool{"app.sched": installed}, nil
	})
	var relay Deliverer
	scheduler := NewScheduler(NewEngine(pool), func() Deliverer { return relay })
	schedule := dueSchedule{ID: uuid.NewString(), TenantID: tenantID, ReportKey: report.Key(),
		Format: FormatCSV, Recipients: []string{"a@example.mn"}, CreatedBy: userID}

	if err := scheduler.produceAndDeliver(ctx, schedule); !errors.Is(err, ErrDeliveryNotConfigured) {
		t.Fatalf("with no relay: %v", err)
	}
	sent := &recordingDeliverer{}
	relay = sent // configured in the console after boot
	if err := scheduler.produceAndDeliver(ctx, schedule); err != nil || sent.sent != 1 {
		t.Fatalf("a relay configured after boot was not used: %v, %d sent", err, sent.sent)
	}

	installed = false
	if err := scheduler.produceAndDeliver(ctx, schedule); err == nil || sent.sent != 1 {
		t.Errorf("a report whose app was removed still went out: %v", err)
	}
	installed = true

	if _, err := pool.Exec(ctx, `UPDATE workspace.memberships SET active = false WHERE tenant_id = $1::uuid AND user_id = $2::uuid`, tenantID, userID); err != nil {
		t.Fatal(err)
	}
	if err := scheduler.produceAndDeliver(ctx, schedule); err == nil || sent.sent != 1 {
		t.Errorf("a schedule whose author left the organisation still sent its numbers: %v", err)
	}
}
