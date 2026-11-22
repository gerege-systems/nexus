// Package audit records what was done, by whom, to what.
//
// A record goes two places. The log line is what it has always been: structured
// output that a collector ships to Loki, and the only trace left when the
// database is the thing that is broken. The row in audit_events is the one that
// can be searched a month later, filtered to an organisation, and shown to the
// people whose data was read — which is what §3.5 of the monitoring proposal
// requires before one tenant may see anything of another's.
//
// There are two ways in, and the difference is what happens when the row cannot
// be written.
//
//   - RecordTx writes the row inside the caller's transaction, so the act and
//     its row commit together or not at all. For the acts that change who may
//     do what or how somebody proves who they are — roles, administrators,
//     passwords, second factors, passkeys, the link between two organisations
//     — each made in one transaction its handler holds. A
//     row that cannot be written undoes the change and the caller answers 500;
//     a change nobody can trace is worse than one that has to be retried.
//   - Record writes after the act, on the pool, best effort. For everything
//     else, and for acts that are not one transaction of ours (a sign-in that
//     issues a session, an install). An audit row failing there must not fail
//     the act it records; the log line has already been written by then, and
//     the loss is logged at ERROR and counted (audit_record_failures_total).
//
// Either way the chain itself — sequence, previous hash, timestamp — is the
// database's: the BEFORE INSERT trigger computes it under a per-organisation
// advisory lock (00169_baseline, workspace.audit_events_chain).
package audit

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
)

type AuditEvent struct {
	TenantID  string         `json:"tenant_id"`
	UserID    string         `json:"user_id"`
	Action    string         `json:"action"`
	Resource  string         `json:"resource"`
	Details   map[string]any `json:"details"`
	Timestamp time.Time      `json:"timestamp"`
}

// writeTimeout bounds one best-effort insert (Record). It runs on the request
// path, so it is bounded; it is no longer a second, because the insert waits
// for the organisation's chain lock (for tenant-less events, one lock for the
// whole platform), and a second is a short wait for it under a burst. Below the
// pool's lock_timeout and statement_timeout, so a wait that long is ended here
// and counted rather than ended by the server.
const writeTimeout = 5 * time.Second

// insertEvent is the one statement both paths write with. tenant_id is cast
// through NULLIF so that NoTenant stores as NULL (see NoTenant).
const insertEvent = `INSERT INTO workspace.audit_events (tenant_id, user_id, action, resource, details)
	 VALUES (NULLIF($1, '')::uuid, NULLIF($2, ''), $3, $4, $5)`

// db is the pool the rows go to. Package level rather than a parameter because
// Record has sixty-eight call sites across every module, all of which pass a
// context and none of which hold a pool — threading one through would have been
// a change to sixty-eight signatures to add a side effect none of them care
// about. Nil until UseDatabase is called, and nil simply means the log line is
// the whole record, which is what this package did before the table existed.
var db *pgxpool.Pool

// UseDatabase gives the package somewhere to persist to. Called once, from
// server construction, before any request is served.
//
// Process-global by design (see db above), which means one process holds one
// audit destination: two servers built in one test binary share it, and the
// last UseDatabase wins. A test that needs isolation calls UseDatabase(nil) in
// t.Cleanup, which restores "log line only".
func UseDatabase(pool *pgxpool.Pool) { db = pool }

// impersonationKey marks a request as an operator acting as somebody else.
//
// A context value rather than a parameter, because Record has sixty-eight call
// sites and none of them should have to remember this — the whole value of the
// mark is that it cannot be forgotten by the one handler where it matters.
type impersonationKey struct{}

// MarkImpersonated says that everything recorded from this context was done by
// a platform operator wearing somebody's account.
//
// Called once, by the platform's authentication middleware, from the session
// row. From there every audit row the request writes carries the mark, so the
// organisation reading its own trail sees which entries were ours — which is
// the promise §3.B makes to them.
func MarkImpersonated(ctx context.Context, operatorID string) context.Context {
	return context.WithValue(ctx, impersonationKey{}, operatorID)
}

func impersonatedBy(ctx context.Context) string {
	operatorID, _ := ctx.Value(impersonationKey{}).(string)
	return operatorID
}

// NoTenant is the tenantID for an act that belongs to no organisation.
//
// The empty string and not a word, because persist casts this column to uuid
// and NULLIF turns only the empty string into NULL. "unknown" reads perfectly
// well in a log line and cannot be stored: it sat in two call sites from
// 2026-08-08, and the effect was that **no failed sign-in was ever written to
// the audit table** on any deployment. The row went to the log and the insert
// was refused, once per attempt, under a WARN nobody reads.
//
// A named constant rather than a bare "" at the call sites so that the next
// person writing this has something to reach for that is right, and so that the
// wrong value has a greppable opposite.
const NoTenant = ""

// Anonymous is the userID for somebody who has not been identified yet — the
// failed sign-in, the consent screen before the account is known.
//
// A word rather than empty, and it stores: user_id is text precisely so it can
// say this. The asymmetry with NoTenant is the schema's, not a preference.
const Anonymous = "anonymous"

// Record logs the event and stores it after the act, best effort: a row that
// cannot be stored is logged at ERROR and counted, and the caller carries on.
// An act made in a transaction the caller holds is recorded with RecordTx.
func Record(ctx context.Context, tenantID, userID, action, resource string, details map[string]any) {
	details = withImpersonation(ctx, details)
	logEvent(tenantID, userID, action, resource, details)
	persist(ctx, tenantID, userID, action, resource, details)
	tell(ctx, AuditEvent{TenantID: tenantID, UserID: userID, Action: action, Resource: resource, Details: details, Timestamp: time.Now().UTC()})
}

// listener hears every act recorded after the fact (Record) for an organisation: the organisation's
// webhooks (integration.Manager.DispatchEvent, wired in server/app). Nil until OnRecord is called.
//
// Only Record's acts, not RecordTx's: those are told before their transaction commits, and an event
// a subscriber hears for a change that then rolls back is worse than one it never hears.
var listener func(ctx context.Context, e AuditEvent)

// OnRecord sets who hears the organisation's acts recorded after the fact. Called once, from server
// construction, before any request is served (as UseDatabase).
func OnRecord(f func(ctx context.Context, e AuditEvent)) { listener = f }

// tell passes an organisation's act to the listener off the request path: the act is done, its
// subscribers need not hold up the answer to it. The request's values go with it (the tenant binding
// the listener reads under), its cancellation does not.
func tell(ctx context.Context, e AuditEvent) {
	if listener == nil || e.TenantID == NoTenant {
		return
	}
	hear := listener
	bound := context.WithoutCancel(ctx)
	async.Go("audit-listener", func() { hear(bound, e) })
}

// RecordTx stores the event inside tx, the transaction that makes the change it
// describes, so that the two commit together or neither does. It returns the
// error rather than logging it: the caller rolls back and answers 500, and
// nothing has been lost — the change did not happen either.
//
// Call it as the last statement before the commit. The insert takes the
// organisation's chain lock (see the package comment), and taken last it is
// held only for the commit, and never while waiting on a row lock of the
// change — so no two transactions can each hold one of the pair and wait for
// the other.
//
// The row is written as whatever role tx's connection is bound to, which is
// the binding the caller began tx with; tenantID must be one that binding may
// write (its own organisation, or NoTenant for the person themselves).
//
// The log line goes out once the row is in, before the commit: a commit that
// then fails is the caller's 500, logged by httpx.ServerError beside it.
func RecordTx(ctx context.Context, tx pgx.Tx, tenantID, userID, action, resource string, details map[string]any) error {
	details = withImpersonation(ctx, details)
	if details == nil {
		details = map[string]any{}
	}
	if _, err := tx.Exec(ctx, insertEvent, tenantID, userID, action, resource, details); err != nil {
		return fmt.Errorf("audit: record %s: %w", action, err)
	}
	logEvent(tenantID, userID, action, resource, details)
	return nil
}

// withImpersonation marks the details of an act an operator did wearing
// somebody's account.
func withImpersonation(ctx context.Context, details map[string]any) map[string]any {
	if operatorID := impersonatedBy(ctx); operatorID != "" {
		if details == nil {
			details = map[string]any{}
		}
		details["impersonated"] = true
		details["operator_id"] = operatorID
	}
	return details
}

func logEvent(tenantID, userID, action, resource string, details map[string]any) {
	slog.Info("AUDIT_EVENT",
		"tenant_id", tenantID,
		"user_id", userID,
		"action", action,
		"resource", resource,
		"details", details,
		"timestamp", time.Now().Format(time.RFC3339),
	)
}

// persist writes the row, or says why it could not.
//
// The context keeps its values and loses its cancellation: the tenant binding
// dbguard reads lives in those values, so a bare context.Background() would
// write the row as the login role and skip the row-level check that proves the
// tenant is the one the caller is acting for. A client that has hung up, on the
// other hand, must not take the audit row with it — the act it describes
// already happened.
func persist(ctx context.Context, tenantID, userID, action, resource string, details map[string]any) {
	if db == nil {
		return
	}
	if details == nil {
		details = map[string]any{}
	}

	writeCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), writeTimeout)
	defer cancel()

	if _, err := db.Exec(writeCtx, insertEvent, tenantID, userID, action, resource, details); err != nil {
		// Error, not Warn: the log line above still has the event, but the row
		// is missing from the organisation's trail and the hash chain does not
		// show the gap — the chain is over the rows that exist. The counter is
		// what makes that loss visible. The event name and the organisation
		// only: the details can carry an address or a name.
		telemetry.RecordAuditFailure(action)
		slog.Error("audit: could not persist the event",
			"action", action, "tenant_id", tenantID, "error", err)
	}
}
