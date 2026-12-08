/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package support

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/waysin"
)

// The rest of the help desk: switching an account off and on, clearing a
// second factor somebody lost, removing a passkey or a linked identity, and
// putting an account on (or taking it off) the deletion list. Each is one
// action about one person with a reason, recorded like the rest of this file's
// neighbours. None of them reads or sets a secret: migration 00240 grants the
// columns these statements filter on and nothing that would let the console
// sign in as anybody.

var (
	// ErrPasskeyNotFound is a passkey that is not this person's, or not there.
	ErrPasskeyNotFound = errors.New("no such passkey")
	// ErrDeletionNotScheduled is a cancel with nothing to cancel.
	ErrDeletionNotScheduled = errors.New("this account is not scheduled for deletion")
	// ErrDeletionScheduled is a second schedule.
	ErrDeletionScheduled = errors.New("this account is already scheduled for deletion")
)

// Deactivate switches an account off and ends every way it is signed in.
func (s *Service) Deactivate(ctx context.Context, sess operator.Session, userID, reason string) error {
	return s.setActive(ctx, sess, userID, reason, false)
}

// Activate switches an account back on. Nothing it had is restored: the
// person signs in again.
func (s *Service) Activate(ctx context.Context, sess operator.Session, userID, reason string) error {
	return s.setActive(ctx, sess, userID, reason, true)
}

func (s *Service) setActive(ctx context.Context, sess operator.Session, userID, reason string, active bool) error {
	var wasActive bool
	err := s.db.QueryRow(operator.Scoped(ctx),
		`SELECT active FROM registry.users WHERE id = $1::uuid`, userID).Scan(&wasActive)
	if errors.Is(err, pgx.ErrNoRows) || (err != nil && operator.IsInvalidUUID(err)) {
		return ErrUserNotFound
	}
	if err != nil {
		return fmt.Errorf("control plane: read the person: %w", err)
	}
	action := "user.activate"
	if !active {
		action = "user.deactivate"
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     action,
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
		Before:     map[string]any{"active": wasActive},
		After:      map[string]any{"active": active},
	}, func(ctx context.Context, tx pgx.Tx) error {
		if _, err := tx.Exec(ctx,
			`UPDATE registry.users SET active = $2 WHERE id = $1::uuid`, userID, active); err != nil {
			return fmt.Errorf("set active: %w", err)
		}
		if active {
			return nil
		}
		_, _, err := endEveryWayIn(ctx, tx, userID)
		return err
	})
}

// ResetTwoFactor removes the authenticator and the recovery codes, so the
// person signs in with their password alone and can enrol again.
func (s *Service) ResetTwoFactor(ctx context.Context, sess operator.Session, userID, reason string) error {
	if _, err := s.person(ctx, userID); err != nil {
		return err
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "user.2fa.reset",
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
	}, func(ctx context.Context, tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `DELETE FROM registry.user_totp WHERE user_id = $1::uuid`, userID); err != nil {
			return fmt.Errorf("remove the authenticator: %w", err)
		}
		if _, err := tx.Exec(ctx, `DELETE FROM registry.user_recovery_codes WHERE user_id = $1::uuid`, userID); err != nil {
			return fmt.Errorf("remove the recovery codes: %w", err)
		}
		return nil
	})
}

// DeletePasskey removes one of somebody's passkeys.
func (s *Service) DeletePasskey(ctx context.Context, sess operator.Session, userID, passkeyID, reason string) error {
	if _, err := s.person(ctx, userID); err != nil {
		return err
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "user.passkey.delete",
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
		Before:     map[string]any{"passkey_id": passkeyID},
	}, func(ctx context.Context, tx pgx.Tx) error {
		tag, err := tx.Exec(ctx,
			`DELETE FROM registry.user_passkeys WHERE id = $1::uuid AND user_id = $2::uuid`, passkeyID, userID)
		if err != nil {
			if operator.IsInvalidUUID(err) {
				return ErrPasskeyNotFound
			}
			return fmt.Errorf("remove the passkey: %w", err)
		}
		if tag.RowsAffected() == 0 {
			return ErrPasskeyNotFound
		}
		return nil
	})
}

// UnlinkIdentity removes one linked identity, with the same guard the person's
// own unlink has (waysin.Unlink): never the last way in. An e-ID identity is
// one per person, so it is named by kind alone; the console only ever sees its
// subject masked.
func (s *Service) UnlinkIdentity(ctx context.Context, sess operator.Session, userID, kind, issuer, subject, reason string) error {
	if kind != "eid" && kind != "sso" {
		return waysin.ErrUnknownKind
	}
	if _, err := s.person(ctx, userID); err != nil {
		return err
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "user.identity.unlink",
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
		Before:     map[string]any{"kind": kind, "issuer": issuer},
	}, func(ctx context.Context, tx pgx.Tx) error {
		if kind == "eid" {
			err := tx.QueryRow(ctx,
				`SELECT person_etsi FROM registry.user_eid_identities WHERE user_id = $1::uuid`, userID).Scan(&subject)
			if errors.Is(err, pgx.ErrNoRows) {
				return waysin.ErrNoSuch
			}
			if err != nil {
				return fmt.Errorf("read the e-ID identity: %w", err)
			}
		}
		return waysin.Unlink(ctx, tx, userID, kind, issuer, subject)
	})
}

// ScheduleAccountDeletion puts an account on the deletion list, thirty days
// out, through the same database function the person's own "delete my
// account" calls: it refuses the only admin of an organisation and ends the
// sessions. Signing in before the date takes it off again, as it does for them.
func (s *Service) ScheduleAccountDeletion(ctx context.Context, sess operator.Session, userID, reason string) error {
	if _, err := s.person(ctx, userID); err != nil {
		return err
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "user.deletion.schedule",
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
	}, func(ctx context.Context, tx pgx.Tx) error {
		var scheduled bool
		if err := tx.QueryRow(ctx,
			// FOR UPDATE: two schedules sent together must not both pass the
			// check; the second waits and then sees the first's date.
			`SELECT deletion_scheduled_at IS NOT NULL FROM registry.users WHERE id = $1::uuid FOR UPDATE`, userID).Scan(&scheduled); err != nil {
			return fmt.Errorf("read the account: %w", err)
		}
		if scheduled {
			return ErrDeletionScheduled
		}
		_, err := tx.Exec(ctx, `SELECT registry.schedule_account_deletion($1::uuid)`, userID)
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "55000" {
			return operator.Conflict("the only admin of " + pgErr.Hint)
		}
		if err != nil {
			return fmt.Errorf("schedule the deletion: %w", err)
		}
		// The device grants end in the leaving_ends_the_device_grants trigger.
		return nil
	})
}

// CancelAccountDeletion takes an account off the deletion list.
func (s *Service) CancelAccountDeletion(ctx context.Context, sess operator.Session, userID, reason string) error {
	if _, err := s.person(ctx, userID); err != nil {
		return err
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "user.deletion.cancel",
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
	}, func(ctx context.Context, tx pgx.Tx) error {
		tag, err := tx.Exec(ctx,
			`UPDATE registry.users SET deletion_scheduled_at = NULL
			  WHERE id = $1::uuid AND deletion_scheduled_at IS NOT NULL`, userID)
		if err != nil {
			return fmt.Errorf("cancel the deletion: %w", err)
		}
		if tag.RowsAffected() == 0 {
			return ErrDeletionNotScheduled
		}
		return nil
	})
}
