package tenants

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/jackc/pgx/v5"
)

// DeletionGrace is how long an organisation stays recoverable after an
// operator deletes it: the person who notices it is gone is usually not the
// person who deleted it, and they may be on holiday.
const DeletionGrace = 30 * 24 * time.Hour

// ScheduleDeletion deletes an organisation, thirty days from now.
//
// Not a deletion: a date. Everything the organisation has stays where it is
// until the sweep below reaches it, the console counts it down, and
// CancelDeletion puts it back. It is suspended and its sessions end at once,
// so an organisation on its way out stops accumulating work somebody will lose.
func (s *Service) ScheduleDeletion(ctx context.Context, sess operator.Session, tenantID, reason string) error {
	before, err := s.op.StateOf(ctx, tenantID)
	if err != nil {
		return err
	}
	if before.Root {
		return ErrRootTenant
	}
	if before.DeletionScheduledAt != nil {
		return ErrAlreadyScheduled
	}
	defer s.changed(tenantID)
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.deletion.schedule",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     reason,
		Before:     before,
		After:      map[string]any{"grace_days": int(DeletionGrace.Hours() / 24)},
	}, func(ctx context.Context, tx pgx.Tx) error {
		if _, err := tx.Exec(ctx,
			`UPDATE registry.tenants
			    SET deletion_scheduled_at = NOW() + $2::interval,
			        suspended_at = COALESCE(suspended_at, NOW()),
			        suspension_reason = CASE WHEN suspended_at IS NULL
			                                 THEN 'scheduled for deletion'
			                                 ELSE suspension_reason END
			  WHERE id = $1::uuid`, tenantID, DeletionGrace.String()); err != nil {
			return fmt.Errorf("schedule the deletion: %w", err)
		}
		if _, err := tx.Exec(ctx,
			`UPDATE workspace.sessions SET revoked_at = NOW()
			  WHERE tenant_id = $1::uuid AND revoked_at IS NULL AND expires_at > NOW()`,
			tenantID); err != nil {
			return fmt.Errorf("end the organisation's sessions: %w", err)
		}
		return nil
	})
}

// CancelDeletion takes an organisation back off the deletion list. It is the
// one-button recovery the grace period exists for.
func (s *Service) CancelDeletion(ctx context.Context, sess operator.Session, tenantID, reason string) error {
	before, err := s.op.StateOf(ctx, tenantID)
	if err != nil {
		return err
	}
	if before.DeletionScheduledAt == nil {
		return ErrNotScheduled
	}
	defer s.changed(tenantID)
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.deletion.cancel",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     reason,
		Before:     before,
	}, func(ctx context.Context, tx pgx.Tx) error {
		_, err := tx.Exec(ctx,
			`UPDATE registry.tenants SET deletion_scheduled_at = NULL WHERE id = $1::uuid`, tenantID)
		return err
	})
}

// StartDeletionSweep removes organisations whose grace period has run out.
//
// On the platform path, not the console's role, and that is the design rather
// than a convenience: the console holds no DELETE privilege on an
// organisation or its data (its one DELETE is on workspace.membership_roles,
// for replacing a member's roles), so there is no sequence of console
// requests — mistaken, malicious or mis-authorised — that removes an
// organisation. What removes it is time
// having passed, checked by the process itself.
func (s *Service) StartDeletionSweep(ctx context.Context) {
	async.Every(ctx, "control-plane-deletion-sweep", deletionSweepInterval, func(ctx context.Context) error {
		s.SweepDeletions(ctx)
		return nil
	}, async.RunFirst())
}

// deletionSweepInterval is hourly. Nothing needs an organisation gone to the
// minute, and a sweep that runs while somebody is cancelling a deletion should
// be rare enough that the row check below is never the thing that saves them.
const deletionSweepInterval = time.Hour

func (s *Service) SweepDeletions(ctx context.Context) {
	sweepCtx, cancel := context.WithTimeout(ctx, 5*time.Minute)
	defer cancel()

	rows, err := s.db.Query(sweepCtx,
		`SELECT id::text, slug FROM registry.tenants
		  WHERE deletion_scheduled_at IS NOT NULL AND deletion_scheduled_at <= NOW()`)
	if err != nil {
		slog.Warn("control plane: could not look for organisations to delete", "error", err)
		return
	}
	type doomed struct{ id, slug string }
	pending := make([]doomed, 0, 4)
	for rows.Next() {
		var row doomed
		if err := rows.Scan(&row.id, &row.slug); err != nil {
			rows.Close()
			slog.Warn("control plane: could not read an organisation to delete", "error", err)
			return
		}
		pending = append(pending, row)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		slog.Warn("control plane: could not list the organisations to delete", "error", err)
		return
	}

	for _, row := range pending {
		// The condition is repeated in the DELETE rather than trusted from the
		// SELECT above: a cancellation that landed in between must win, and it
		// would not if this deleted by id alone.
		deleted, err := s.purgeTenant(sweepCtx, row.id)
		if err != nil {
			slog.Error("control plane: could not delete an organisation whose grace period ended",
				"tenant_id", row.id, "slug", row.slug, "error", err)
			continue
		}
		if deleted == 0 {
			slog.Info("control plane: a scheduled deletion was cancelled before it ran",
				"tenant_id", row.id, "slug", row.slug)
			continue
		}
		// Loudly. Everything belonging to the organisation went with it, by
		// the cascades every table has carried since 00001, and this line is
		// the last trace of when — the operator_audit rows survive it, because
		// they belong to the platform rather than to the organisation.
		slog.Warn("control plane: an organisation's grace period ended and it was deleted",
			"tenant_id", row.id, "slug", row.slug)
		s.changed(row.id)
	}

	// People who asked for their own account to go (registry.schedule_account_deletion)
	// and did not sign in again within the thirty days. Their home goes with
	// them by owner_user_id's cascade; organisations they belong to keep
	// everything but the membership.
	//
	// One account per statement, each in its own transaction under the purge's
	// own timeout: a single DELETE over every due account cascades through
	// each one's home and would hit the pool's 15s default as the backlog grew,
	// rolling back all of them on every sweep.
	// An account that fails is passed over for the rest of the sweep, so one that
	// always fails does not block every account due after it.
	var deletedAccounts int
	failed := []string{}
	for range accountPurgeBatch {
		id, err := s.purgeOneAccount(sweepCtx, failed)
		if err != nil {
			slog.Error("control plane: could not delete an account whose grace period ended", "error", err)
			if id == "" || sweepCtx.Err() != nil {
				break
			}
			failed = append(failed, id)
			continue
		}
		if id == "" {
			break
		}
		deletedAccounts++
	}
	if deletedAccounts > 0 {
		slog.Warn("control plane: accounts whose grace period ended were deleted", "count", deletedAccounts)
	}
}

// accountPurgeBatch caps how many accounts one sweep deletes; the rest wait
// for the next hourly run.
const accountPurgeBatch = 500

// purgeOneAccount deletes one account whose grace period has ended, other than
// those in skip, and returns its id ("" when none is due). On an error after the
// account was picked it returns that id too, so the sweep can pass it over. The
// row is taken with SKIP LOCKED so two API processes sweeping at once do not
// wait on each other.
func (s *Service) purgeOneAccount(ctx context.Context, skip []string) (string, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return "", fmt.Errorf("begin the account purge: %w", err)
	}
	defer func() { _ = tx.Rollback(context.WithoutCancel(ctx)) }()

	if _, err := tx.Exec(ctx, "SET LOCAL statement_timeout = "+purgeStatementTimeout); err != nil {
		return "", fmt.Errorf("bound the account purge: %w", err)
	}
	var id string
	err = tx.QueryRow(ctx,
		`SELECT id::text FROM registry.users
		  WHERE deletion_scheduled_at IS NOT NULL AND deletion_scheduled_at <= NOW()
		    AND NOT (id = ANY(COALESCE($1::uuid[], ARRAY[]::uuid[])))
		  ORDER BY deletion_scheduled_at LIMIT 1 FOR UPDATE SKIP LOCKED`, skip).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("pick an account to purge: %w", err)
	}
	if _, err := tx.Exec(ctx, `DELETE FROM registry.users WHERE id = $1::uuid`, id); err != nil {
		return id, fmt.Errorf("purge the account: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return id, fmt.Errorf("commit the account purge: %w", err)
	}
	return id, nil
}

// purgeStatementTimeout bounds the one DELETE that cascades through every table
// an organisation owns. The pool's session default (DB_STATEMENT_TIMEOUT, 15s)
// is sized for requests; a large organisation would hit it on every hourly
// sweep and never be deleted. It matches the sweep's own context deadline.
const purgeStatementTimeout = "'5min'"

// purgeTenant deletes one organisation whose grace period has ended and reports
// how many rows the DELETE matched (0 when the deletion was cancelled). It runs
// in its own transaction because SET LOCAL needs one.
func (s *Service) purgeTenant(ctx context.Context, tenantID string) (int64, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return 0, fmt.Errorf("begin the organisation purge: %w", err)
	}
	defer func() { _ = tx.Rollback(context.WithoutCancel(ctx)) }()

	if _, err := tx.Exec(ctx, "SET LOCAL statement_timeout = "+purgeStatementTimeout); err != nil {
		return 0, fmt.Errorf("bound the organisation purge: %w", err)
	}
	tag, err := tx.Exec(ctx,
		`DELETE FROM registry.tenants
		  WHERE id = $1::uuid AND deletion_scheduled_at IS NOT NULL
		    AND deletion_scheduled_at <= NOW()`, tenantID)
	if err != nil {
		return 0, fmt.Errorf("purge the organisation: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, fmt.Errorf("commit the organisation purge: %w", err)
	}
	return tag.RowsAffected(), nil
}

// TenantsAwaitingDeletion is what the console's home screen shows, and it is
// the other half of a grace period being useful: a countdown nobody can see is
// a countdown nobody stops.
func (s *Service) TenantsAwaitingDeletion(ctx context.Context) ([]operator.TenantState, error) {
	rows, err := s.db.Query(operator.Scoped(ctx),
		`SELECT id::text, slug, name, suspended_at, suspension_reason, deletion_scheduled_at
		   FROM registry.tenants WHERE deletion_scheduled_at IS NOT NULL
		  ORDER BY deletion_scheduled_at`)
	if err != nil {
		return nil, fmt.Errorf("control plane: list the organisations awaiting deletion: %w", err)
	}
	states, err := pgx.CollectRows(rows, pgx.RowToStructByPos[operator.TenantState])
	if err != nil {
		return nil, fmt.Errorf("control plane: read an organisation awaiting deletion: %w", err)
	}
	return states, nil
}
