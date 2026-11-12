package reporting

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

type plainReport struct{ fixture }

func (plainReport) Params() []ParamSpec { return nil }

type recordingDeliverer struct {
	sent int
	to   []string // the last run's recipients
}

func (d *recordingDeliverer) Deliver(_ context.Context, to []string, _, _, _ string, _ []byte) error {
	d.sent++
	d.to = to
	return nil
}

// seedOrganisation is an organisation; seedAccount is an account with an
// address of its own; joinOrganisation makes one a member of the other.
func seedOrganisation(t *testing.T, pool *pgxpool.Pool) string {
	t.Helper()
	var tenantID string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, $1) RETURNING id::text`,
		"sched-"+strings.ReplaceAll(uuid.NewString(), "-", "")[:12]).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, tenantID)
	})
	return tenantID
}

func seedAccount(t *testing.T, pool *pgxpool.Pool) (userID, email string) {
	t.Helper()
	email = "sched-" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12] + "@example.mn"
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x','s') RETURNING id::text`,
		email).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1::uuid`, userID)
	})
	return userID, email
}

func joinOrganisation(t *testing.T, pool *pgxpool.Pool, tenantID, userID string, active bool) {
	t.Helper()
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO workspace.memberships (tenant_id, user_id, active) VALUES ($1::uuid, $2::uuid, $3)`,
		tenantID, userID, active); err != nil {
		t.Fatal(err)
	}
}

// A scheduled report is mailed to the organisation's own people and to nobody
// else: an address on the list that is not an active member's account address
// is left out, and a run with nobody left reads nothing and fails by name.
func TestAScheduledReportGoesOnlyToActiveMembers(t *testing.T) {
	ctx := context.Background()
	pool := testutil.DB(t)
	t.Cleanup(resetForTest)
	resetForTest()
	report := plainReport{fixture{key: "sched.recipients", app: "app.sched"}}
	Register(report)
	nexus.Provide[nexus.InstalledApps](func(context.Context, string) (map[string]bool, error) {
		return map[string]bool{"app.sched": true}, nil
	})

	tenantID, elsewhere := seedOrganisation(t, pool), seedOrganisation(t, pool)
	authorID, author := seedAccount(t, pool)
	joinOrganisation(t, pool, tenantID, authorID, true)
	formerID, former := seedAccount(t, pool)
	joinOrganisation(t, pool, tenantID, formerID, false)
	// A member of another organisation: an account here, not one of ours.
	strangerID, stranger := seedAccount(t, pool)
	joinOrganisation(t, pool, elsewhere, strangerID, true)

	sent := &recordingDeliverer{}
	scheduler := NewScheduler(NewEngine(pool), func() Deliverer { return sent })

	var scheduleID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO workspace.report_schedules (tenant_id, report_key, name, cron, format, created_by)
		 VALUES ($1::uuid, $2, 'recipients', '0 6 * * *', 'csv', $3::uuid) RETURNING id::text`,
		tenantID, report.Key(), authorID).Scan(&scheduleID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM workspace.report_schedules WHERE id = $1::uuid`, scheduleID)
	})
	outcome := func() (status, note string) {
		t.Helper()
		if err := pool.QueryRow(ctx,
			`SELECT last_status, last_error FROM workspace.report_schedules WHERE id = $1::uuid`,
			scheduleID).Scan(&status, &note); err != nil {
			t.Fatal(err)
		}
		return status, note
	}
	schedule := dueSchedule{ID: scheduleID, TenantID: tenantID, ReportKey: report.Key(),
		Format: FormatCSV, CreatedBy: authorID}

	// Written with other case and stray space, and twice: one message to the member.
	asWritten := strings.ToUpper(author)
	schedule.Recipients = []string{" " + asWritten + " ", "outsider@elsewhere.example", stranger, former, author}
	scheduler.run(ctx, schedule)
	if sent.sent != 1 || len(sent.to) != 1 || sent.to[0] != asWritten {
		t.Fatalf("sent %d time(s) to %v, want once to the one active member", sent.sent, sent.to)
	}
	if status, note := outcome(); status != "SENT" || note != skippedNote(4) {
		t.Fatalf("a run that left recipients out recorded %q %q", status, note)
	}

	// Members only: nothing to say beside SENT.
	schedule.Recipients = []string{author}
	scheduler.run(ctx, schedule)
	if status, note := outcome(); sent.sent != 2 || status != "SENT" || note != "" {
		t.Fatalf("a run to members only: %d sent, %q %q", sent.sent, status, note)
	}

	// Nobody on the list is ours: nothing goes out.
	schedule.Recipients = []string{"outsider@elsewhere.example", stranger, former}
	scheduler.run(ctx, schedule)
	if status, note := outcome(); sent.sent != 2 || status != "FAILED" ||
		note != "no recipient is an active member of the organisation" {
		t.Fatalf("a run with no member on its list: %d sent, %q %q", sent.sent, status, note)
	}
}

// A schedule is a standing instruction to send an organisation's numbers out.
// Each run checks again what was true when it was written: the relay as it is
// now (not as it was at boot), the report's app still installed, and the person
// who set it up still a member of the organisation.
func TestAScheduledRunChecksAgainAtRunTime(t *testing.T) {
	ctx := context.Background()
	pool := testutil.DB(t)
	t.Cleanup(resetForTest)
	resetForTest()
	report := plainReport{fixture{key: "sched.runtime", app: "app.sched"}}
	Register(report)

	tenantID := seedOrganisation(t, pool)
	userID, email := seedAccount(t, pool)
	joinOrganisation(t, pool, tenantID, userID, true)

	installed := true
	nexus.Provide[nexus.InstalledApps](func(context.Context, string) (map[string]bool, error) {
		return map[string]bool{"app.sched": installed}, nil
	})
	var relay Deliverer
	scheduler := NewScheduler(NewEngine(pool), func() Deliverer { return relay })
	schedule := dueSchedule{ID: uuid.NewString(), TenantID: tenantID, ReportKey: report.Key(),
		Format: FormatCSV, Recipients: []string{email}, CreatedBy: userID}

	if _, err := scheduler.produceAndDeliver(ctx, schedule); !errors.Is(err, ErrDeliveryNotConfigured) {
		t.Fatalf("with no relay: %v", err)
	}
	sent := &recordingDeliverer{}
	relay = sent // configured in the console after boot
	if _, err := scheduler.produceAndDeliver(ctx, schedule); err != nil || sent.sent != 1 {
		t.Fatalf("a relay configured after boot was not used: %v, %d sent", err, sent.sent)
	}

	installed = false
	if _, err := scheduler.produceAndDeliver(ctx, schedule); err == nil || sent.sent != 1 {
		t.Errorf("a report whose app was removed still went out: %v", err)
	}
	installed = true

	if _, err := pool.Exec(ctx, `UPDATE workspace.memberships SET active = false WHERE tenant_id = $1::uuid AND user_id = $2::uuid`, tenantID, userID); err != nil {
		t.Fatal(err)
	}
	if _, err := scheduler.produceAndDeliver(ctx, schedule); err == nil || sent.sent != 1 {
		t.Errorf("a schedule whose author left the organisation still sent its numbers: %v", err)
	}
}
