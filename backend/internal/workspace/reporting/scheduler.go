/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Scheduled reports: one goroutine, one tick a minute, no second process.
 */

package reporting

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/platform/textcut"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// scheduleLockKey is the advisory lock every replica contends for before
// claiming a due schedule.
//
// A PostgreSQL session-level advisory lock rather than a row lock or a leader
// election: it is one number, it is released when the connection goes away
// however it goes away, and it costs nothing when uncontended. The constant is
// arbitrary but must be unique within the database — anything else taking the
// same number would block this sweep and be blocked by it.
const scheduleLockKey int64 = 0x6E657875735F7270 // "nexus_rp"

// Scheduler runs due report schedules.
//
// One goroutine on a one-minute ticker, in the API process. Not a second binary
// and not a cron container: this platform is one process by design, and a
// scheduler that is a separate deployable is a second thing to roll out, watch
// and wake up for.
type Scheduler struct {
	engine    *Engine
	deliverer func() Deliverer
}

// NewScheduler builds it. deliverer is asked on every run (NewDeliverer in
// production), so a relay set in the console after boot is used by the next
// run, as Deliverable already reports. It may answer nil, and nil means a due
// report is still produced and still recorded — with "delivery not configured"
// as its outcome, which is visible on the schedule screen.
func NewScheduler(engine *Engine, deliverer func() Deliverer) *Scheduler {
	return &Scheduler{engine: engine, deliverer: deliverer}
}

// Start launches the ticker. It returns immediately and runs until ctx ends.
func (s *Scheduler) Start(ctx context.Context) {
	// Aligned to the top of the minute. A ticker started at :37 would ask
	// "is this minute due" at :37 of every minute, which is the same set of
	// minutes — but a schedule created for 09:00 firing at 09:00:37 looks
	// wrong to whoever created it, and the alignment costs one sleep.
	async.Every(ctx, "report-scheduler", time.Minute, func(ctx context.Context) error {
		s.sweep(ctx)
		return nil
	}, async.Aligned())
	slog.Info("scheduled reports are running", "delivery_configured", s.deliverer() != nil)
}

// sweep finds the schedules due this minute and runs them.
func (s *Scheduler) sweep(ctx context.Context) {
	// A minute's worth of work at most: the next tick is a minute away, and a
	// sweep still running then would overlap itself.
	sweepCtx, cancel := context.WithTimeout(ctx, 55*time.Second)
	defer cancel()

	// On the platform's clock: "0 8 * * 1" means eight on Monday morning in
	// Ulaanbaatar, which is what the person who typed it meant. Matches reads
	// the wall-clock fields of whatever it is given, so the zone has to be
	// decided here rather than left to the container's.
	due, err := s.claimDue(sweepCtx, nexus.Now())
	if err != nil {
		slog.Error("reports: could not read the schedules", "error", err)
		return
	}
	for _, schedule := range due {
		s.run(sweepCtx, schedule)
	}
}

// dueSchedule is one claimed row.
type dueSchedule struct {
	ID         string
	TenantID   string
	ReportKey  string
	Name       string
	Params     map[string]string
	Format     Format
	Recipients []string
	CreatedBy  string
}

// claimDue reads the active schedules and takes the ones whose expression
// matches this minute, marking them run before anything is produced.
//
// The order is deliberate: claim first, work second. A schedule marked after a
// successful send would be sent twice by a replica that restarted between the
// two, and a report arriving twice is worse than one arriving late — the second
// copy is indistinguishable from a real one and its numbers may differ.
//
// The whole claim runs under one advisory lock on one connection, so two
// replicas ticking in the same second do not both see the same row as unclaimed.
// The lock is taken with pg_try_advisory_lock: a replica that cannot get it
// does nothing this minute, which is correct — another one is already doing it.
// connAcquirer is the one pool capability this file needs and nexus.DB does not
// carry. See claimDue for why it is not on the module-facing handle.
type connAcquirer interface {
	Acquire(ctx context.Context) (*pgxpool.Conn, error)
}

func (s *Scheduler) claimDue(ctx context.Context, now time.Time) ([]dueSchedule, error) {
	// The platform path: this sweep crosses every tenant deliberately, so it
	// runs as the login role and outside the row-level policies, the way the
	// other housekeeping sweeps do.
	ctx = nexus.WithoutWorkspace(ctx)

	// A pinned connection, because pg_try_advisory_lock is session-scoped: taken
	// on one connection and released on another it would do nothing at all.
	//
	// Asked for by assertion rather than through nexus.DB, and deliberately.
	// Pinning a connection out of the pool is a platform capability — this sweep
	// crosses every tenant and holds a lock the whole deployment shares — and
	// putting Acquire on the handle app modules are given would offer every
	// module the ability to exhaust the pool. The reports app is where this
	// happens to be started from; it is not the reports app's power.
	pool, ok := s.engine.DB().(connAcquirer)
	if !ok {
		// Only a test double reaches this. Doing nothing is the correct sweep
		// for a handle that cannot hold a lock: the alternative is running it
		// unlocked on every replica at once.
		slog.Warn("reports: the schedule sweep needs a connection pool; skipping")
		return nil, nil
	}
	conn, err := pool.Acquire(ctx)
	if err != nil {
		return nil, fmt.Errorf("take a connection for the schedule sweep: %w", err)
	}
	defer conn.Release()

	var locked bool
	if err := conn.QueryRow(ctx, `SELECT pg_try_advisory_lock($1)`, scheduleLockKey).Scan(&locked); err != nil {
		return nil, fmt.Errorf("take the schedule lock: %w", err)
	}
	if !locked {
		return nil, nil
	}
	defer func() {
		if err := dbguard.ReleaseSessionLock(context.WithoutCancel(ctx), conn, scheduleLockKey); err != nil {
			// Not fatal: the connection was closed, so the lock went with it
			// instead of back to the pool, where it would have stopped every
			// later sweep on every replica.
			slog.Warn("reports: could not release the schedule lock", "error", err)
		}
	}()

	rows, err := conn.Query(ctx, `
		SELECT id, tenant_id, report_key, name, params, cron, format, recipients,
		       coalesce(created_by::text, ''), last_run_at
		  FROM workspace.report_schedules
		 WHERE active`)
	if err != nil {
		return nil, err
	}

	minute := now.Truncate(time.Minute)
	var due []dueSchedule
	var claimed []string

	for rows.Next() {
		var (
			schedule   dueSchedule
			expression string
			format     string
			params     map[string]any
			lastRun    *time.Time
		)
		if err := rows.Scan(&schedule.ID, &schedule.TenantID, &schedule.ReportKey,
			&schedule.Name, &params, &expression, &format, &schedule.Recipients,
			&schedule.CreatedBy, &lastRun); err != nil {
			rows.Close()
			return nil, err
		}

		parsed, err := ParseCron(expression)
		if err != nil {
			// Stored expressions are validated on write, so this is a row that
			// predates the validation or was edited in SQL. Skipped and named
			// rather than crashing the sweep for every other schedule.
			slog.Warn("reports: a schedule has an unreadable expression",
				"schedule_id", schedule.ID, "cron", expression, "error", err)
			continue
		}
		if !parsed.Matches(minute) {
			continue
		}
		// Already run this minute — by this replica a moment ago, or by another
		// one before it took the lock.
		if lastRun != nil && !lastRun.Truncate(time.Minute).Before(minute) {
			continue
		}

		schedule.Format = Format(format)
		schedule.Params = stringifyParams(params)
		due = append(due, schedule)
		claimed = append(claimed, schedule.ID)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}

	if len(claimed) > 0 {
		if _, err := conn.Exec(ctx,
			`UPDATE workspace.report_schedules SET last_run_at = $2, updated_at = NOW() WHERE id = ANY($1)`,
			claimed, minute); err != nil {
			// Nothing is sent if the claim could not be written. Sending
			// anyway would be the double-delivery this whole function exists
			// to prevent.
			return nil, fmt.Errorf("claim the due schedules: %w", err)
		}
	}
	return due, nil
}

// run produces one scheduled report and delivers it.
func (s *Scheduler) run(ctx context.Context, schedule dueSchedule) {
	status, failure := "SENT", ""

	skipped, err := s.produceAndDeliver(ctx, schedule)
	if err != nil {
		status = "FAILED"
		failure = runFailure(err)
		slog.Error("reports: a scheduled report did not go out",
			"schedule_id", schedule.ID, "report", schedule.ReportKey, "error", err)
	} else if skipped > 0 {
		// Sent, and said so — with the reason somebody on the list stopped
		// receiving it, which is otherwise known only to them.
		failure = skippedNote(skipped)
	}

	// Recorded whichever way it went. A schedule that has been failing for a
	// month is exactly the thing nobody notices: the report simply stops
	// arriving, and only the recipient knows.
	if _, err := s.engine.DB().Exec(nexus.WithoutWorkspace(context.WithoutCancel(ctx)),
		`UPDATE workspace.report_schedules SET last_status = $2, last_error = $3, updated_at = NOW() WHERE id = $1`,
		schedule.ID, status, textcut.Bytes(failure, 500)); err != nil {
		slog.Error("reports: could not record a scheduled run", "schedule_id", schedule.ID, "error", err)
	}
}

// runStage names the step a scheduled run failed at, in words that may be
// stored in last_error and shown to the organisation's administrators. What it
// wraps — a PostgreSQL error describing the schema, the mail provider's reply —
// is for the log only.
type runStage struct {
	stage string
	err   error
}

func (e *runStage) Error() string { return e.stage + ": " + e.err.Error() }
func (e *runStage) Unwrap() error { return e.err }

// runFailure is what last_error records about a failed run.
func runFailure(err error) string {
	var stage *runStage
	switch {
	case errors.Is(err, ErrDeliveryNotConfigured):
		return ErrDeliveryNotConfigured.Error()
	case errors.As(err, &stage):
		return stage.stage
	default:
		return "the report could not be produced"
	}
}

// skippedNote is what a run that went out records beside SENT when some of its
// recipients were left out.
func skippedNote(skipped int) string {
	return fmt.Sprintf("sent; %d recipient(s) skipped: not an active member of the organisation", skipped)
}

// produceAndDeliver runs one schedule. It answers how many of the stored
// recipients were left out of a run that went out (memberRecipients).
func (s *Scheduler) produceAndDeliver(ctx context.Context, schedule dueSchedule) (int, error) {
	report, ok := Get(schedule.ReportKey)
	if !ok {
		return 0, &runStage{"the report is not in this build", fmt.Errorf("report %q", schedule.ReportKey)}
	}

	// What was true when the schedule was written is checked again: the app
	// the report belongs to may have been removed, and the person whose
	// instruction this is may have left. A schedule outliving either would go
	// on sending the organisation's numbers on nobody's authority.
	installed, err := nexus.AppsOf(ctx, schedule.TenantID)
	if err != nil {
		return 0, &runStage{"could not check the report's app", err}
	}
	if !installed[report.App()] {
		return 0, &runStage{"the report's app is no longer installed", fmt.Errorf("app %q", report.App())}
	}
	if err := s.authorStillMember(ctx, schedule); err != nil {
		return 0, err
	}
	// Before the numbers are read: a run with nobody left to send to reads
	// nothing out of the database.
	recipients, err := s.memberRecipients(ctx, schedule)
	if err != nil {
		return 0, err
	}
	skipped := len(schedule.Recipients) - len(recipients)

	params, err := Bind(report, schedule.Params, "mn")
	if err != nil {
		return 0, &runStage{"the stored parameters are no longer valid", err}
	}

	result, err := s.engine.Run(ctx, schedule.TenantID, report, params)
	if err != nil {
		return 0, &runStage{"the report query failed", err}
	}

	title := LocalizedTitle(report.Titles(), "mn", report.Key())
	payload, err := Export(schedule.Format, title, result, "mn")
	if err != nil {
		return 0, &runStage{"the export could not be rendered", err}
	}

	// Audited before delivery, and audited whether or not delivery is
	// configured: the fact that the numbers were read out of the database is
	// the auditable act. Who received them is in the same record.
	audit.Record(nexus.WithWorkspaceID(ctx, schedule.TenantID), schedule.TenantID, schedule.CreatedBy,
		"reports.scheduled_run", schedule.ReportKey, map[string]any{
			"schedule_id": schedule.ID,
			"format":      string(schedule.Format),
			"rows":        len(result.Rows),
			"recipients":  len(recipients),
			"skipped":     skipped,
		})

	deliverer := s.deliverer()
	if deliverer == nil {
		return 0, ErrDeliveryNotConfigured
	}

	subject := title
	if schedule.Name != "" {
		subject = schedule.Name + " — " + title
	}
	body := fmt.Sprintf(
		"%s\n\nХугацаа: %s\nМөрийн тоо: %d\n\nЭнэ бол Gerege Nexus-ийн товлосон тайлан. Хавсралтыг үзнэ үү.\n",
		title, nexus.Now().Format("2006-01-02 15:04"), len(result.Rows))

	if err := deliverer.Deliver(ctx, recipients, subject, body,
		Filename(report.Key(), schedule.Format), payload); err != nil {
		return 0, &runStage{"the report could not be delivered", err}
	}
	if skipped > 0 {
		// Counts only: an address is somebody's, and the log is not the place for it.
		slog.Warn("reports: a scheduled report left out recipients who are not members",
			"schedule_id", schedule.ID, "sent", len(recipients), "skipped", skipped)
	}
	return skipped, nil
}

// memberRecipients keeps the stored recipients a run may be mailed to: the
// account address of an active member of the organisation, and nothing else.
//
// The list is written by whoever may edit schedules, and until this check any
// address typed there was sent the organisation's numbers on every run, for as
// long as the schedule lived. Membership is the one thing the platform itself
// can verify about an address: the organisation admitted that person, and
// removing them stops the mail on the next run. An address the organisation
// proved in some other way (a customer's, a shared mailbox) is not accepted
// here — which of those may receive a report is a decision this code cannot
// make for the organisation.
//
// Checked at run time rather than when the schedule is saved, for the reason
// authorStillMember is: what was true then has to be true now.
func (s *Scheduler) memberRecipients(ctx context.Context, schedule dueSchedule) ([]string, error) {
	asked := make([]string, 0, len(schedule.Recipients))
	for _, address := range schedule.Recipients {
		asked = append(asked, normalAddress(address))
	}
	rows, err := s.engine.DB().Query(nexus.WithoutWorkspace(ctx),
		`SELECT lower(u.email)
		   FROM workspace.memberships m
		   JOIN registry.users u ON u.id = m.user_id
		  WHERE m.tenant_id = $1::uuid AND m.active AND u.active
		    AND lower(u.email) = ANY($2::text[])`,
		schedule.TenantID, asked)
	if err != nil {
		return nil, &runStage{"could not check the recipients", err}
	}
	members, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, &runStage{"could not check the recipients", err}
	}
	kept := keepMembers(schedule.Recipients, members)
	if len(kept) == 0 {
		return nil, &runStage{"no recipient is an active member of the organisation",
			fmt.Errorf("%d recipient(s) on schedule %s", len(schedule.Recipients), schedule.ID)}
	}
	return kept, nil
}

// normalAddress is an address as it is compared: surrounding space and case ignored.
func normalAddress(address string) string {
	return strings.ToLower(strings.TrimSpace(address))
}

// keepMembers answers the recipients whose address is among members (already
// lower-cased), in the order they were written and each once.
func keepMembers(recipients, members []string) []string {
	var kept, seen []string
	for _, address := range recipients {
		normal := normalAddress(address)
		if normal == "" || !slices.Contains(members, normal) || slices.Contains(seen, normal) {
			continue
		}
		seen = append(seen, normal)
		kept = append(kept, strings.TrimSpace(address))
	}
	return kept
}

// authorStillMember refuses a run whose author is no longer an active member
// of the organisation. A schedule with no recorded author (written before
// created_by was kept) runs as before.
//
// ponytail: membership, not the reports app's own permission — that code is
// the external app's and not known here; add it if the SDK ever names it.
func (s *Scheduler) authorStillMember(ctx context.Context, schedule dueSchedule) error {
	if schedule.CreatedBy == "" {
		return nil
	}
	var member bool
	if err := s.engine.DB().QueryRow(nexus.WithoutWorkspace(ctx),
		`SELECT EXISTS (SELECT 1 FROM workspace.memberships
		                 WHERE tenant_id = $1::uuid AND user_id = $2::uuid AND active)`,
		schedule.TenantID, schedule.CreatedBy).Scan(&member); err != nil {
		return &runStage{"could not check who set up the schedule", err}
	}
	if !member {
		return &runStage{"the person who set up this schedule is no longer a member",
			fmt.Errorf("user %s", schedule.CreatedBy)}
	}
	return nil
}

// stringifyParams turns a stored JSON parameter object back into the string
// form Bind validates.
//
// Round-tripping through strings rather than trusting the JSON types is what
// makes a schedule stored last year still safe to run: the report's declaration
// may have changed since, and Bind is the only thing that knows what it accepts
// now.
func stringifyParams(params map[string]any) map[string]string {
	raw := make(map[string]string, len(params))
	for key, value := range params {
		switch typed := value.(type) {
		case string:
			raw[key] = typed
		case bool:
			raw[key] = fmt.Sprint(typed)
		case float64:
			raw[key] = fmt.Sprintf("%v", typed)
		case nil:
			raw[key] = ""
		default:
			raw[key] = fmt.Sprint(typed)
		}
	}
	return raw
}
