/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package accounts

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	kerneleid "github.com/gerege-systems/nexus/backend/internal/platform/eid"
	"github.com/gerege-systems/nexus/backend/internal/platform/pgerr"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// An organisation's member invitation (access/invitations.go, migration
// 00212) is the pre-registration of preregister.go, filed by an
// organisation's administrator for that organisation and carrying the role it
// gives. It is matched the way preRegistered matches — by the register number
// the e-ID answer carries — and it is what the access mode leaves open.
//
// Who is asked:
//
//   - A person whose account this sign-in opens is taken in at once, in the
//     transaction that opens the account. On a private platform the
//     invitation is the only reason the account may exist, so when no
//     invitation can be honoured — revoked meanwhile, the organisation full,
//     suspended or being deleted — the account is not opened at all.
//   - A person a console operator filed by register number and who has never
//     signed in (no civil id yet) is taken in at that first sign-in too.
//   - Anybody else already has an account here, and joining an organisation
//     is theirs to decide: the invitation waits as an offer they accept or
//     decline (PendingInvitations, AnswerInvitation).
//
// An invitation never files a person ahead of the sign-in, so one that is
// revoked or runs out leaves nothing behind that could still sign in; and the
// register number is cleared from it the moment it is answered.

// maxInvitationsAccepted bounds how many organisations one sign-in joins.
const maxInvitationsAccepted = 20

// invitationsFrom and admitting are the invitations a register number may
// accept: neither answered nor revoked, not expired, from an organisation
// that is neither suspended nor being deleted. An invitation of an
// organisation that cannot take anybody in admits nobody.
const (
	invitationsFrom = `
	  FROM workspace.member_invitations i
	  JOIN registry.tenants t ON t.id = i.tenant_id`
	admitting = `
	 WHERE i.revoked_at IS NULL AND i.accepted_at IS NULL AND i.declined_at IS NULL AND i.expires_at > now()
	   AND t.kind = 'organisation' AND t.suspended_at IS NULL AND t.deletion_scheduled_at IS NULL`
)

// ErrNoSuchInvitation is an invitation the caller may not answer: not theirs,
// already answered, revoked, expired or from an organisation that cannot take
// people in. One answer for all of them, so it says nothing about the others.
var ErrNoSuchInvitation = errors.New("no such invitation")

// ErrInvitationNotAccepted is an invitation that cannot be honoured now: the
// organisation is full, or it switched this person's membership off after
// inviting them.
var ErrInvitationNotAccepted = errors.New("the organisation cannot take this person in now")

// PendingInvitation is an offer as the invited person reads it: the
// organisation and the role, never the register number it was filed under.
type PendingInvitation struct {
	ID           string    `json:"id"`
	Organisation string    `json:"organisation"`
	Role         string    `json:"role"`
	ExpiresAt    time.Time `json:"expires_at"`
}

// UseGrantInvalidation hands over how an organisation's cached grants are
// dropped (the access package's cache, on the invalidation bus): this package
// does not import access. A membership or role an invitation adds then applies
// at once rather than when the cache next expires.
func (a *Accounts) UseGrantInvalidation(forget func(tenantID string)) { a.forgetGrants = forget }

// invitationRegNumber is the register number an invitation is filed under
// (access folds it the same way), as e-ID answered it.
func invitationRegNumber(identity *kerneleid.EIDIdentity) string {
	if identity == nil {
		return ""
	}
	return kerneleid.FoldRegNumber(identity.RegNumber)
}

// invited reports whether an organisation holds an invitation for this
// identity's register number that admits a new account.
func (a *Accounts) invited(ctx context.Context, identity *kerneleid.EIDIdentity) (bool, error) {
	reg := invitationRegNumber(identity)
	if reg == "" {
		return false, nil
	}
	var open bool
	if err := a.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1`+invitationsFrom+admitting+` AND i.reg_number = $1)`, reg).Scan(&open); err != nil {
		return false, fmt.Errorf("look for an invitation: %w", err)
	}
	return open, nil
}

type invitation struct {
	id, tenantID string
	roleID       *string
	createdAt    time.Time
}

// lockInvitations reads and locks the admitting invitations matching cond,
// in organisation order so that two transactions meet them in one order.
func lockInvitations(ctx context.Context, tx pgx.Tx, cond string, args ...any) ([]invitation, error) {
	rows, err := tx.Query(ctx, `SELECT i.id::text, i.tenant_id::text, i.role_id::text, i.created_at`+
		invitationsFrom+admitting+cond+` ORDER BY i.tenant_id LIMIT `+strconv.Itoa(maxInvitationsAccepted)+` FOR UPDATE OF i`, args...)
	if err != nil {
		return nil, fmt.Errorf("read the invitations: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (invitation, error) {
		var v invitation
		err := row.Scan(&v.id, &v.tenantID, &v.roleID, &v.createdAt)
		return v, err
	})
}

// userMayJoin is false for an account that is switched off or leaving: an
// invitation does not attach a membership to it, and nothing says why.
func userMayJoin(ctx context.Context, tx pgx.Tx, userID string) (bool, error) {
	var may bool
	err := tx.QueryRow(ctx, `SELECT active AND deletion_scheduled_at IS NULL FROM registry.users WHERE id = $1::uuid`, userID).Scan(&may)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("read the account: %w", err)
	}
	return may, nil
}

// admit makes userID a member through inv, inside tx, and spends the
// invitation. False, with nothing written, when it cannot now: the
// organisation's hard seat quota is full, or the organisation switched this
// person's membership off after writing the invitation (inviting again, which
// renews it, is how an administrator takes somebody back).
func (a *Accounts) admit(ctx context.Context, tx pgx.Tx, userID string, inv invitation) (bool, error) {
	var membershipID string
	var active bool
	var deactivatedAt *time.Time
	err := tx.QueryRow(ctx,
		`SELECT id::text, active, deactivated_at FROM workspace.memberships WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
		inv.tenantID, userID).Scan(&membershipID, &active, &deactivatedAt)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		if err := a.authn.CheckUserQuota(ctx, tx, inv.tenantID); err != nil {
			if errors.Is(err, auth.ErrQuotaExceeded) {
				return false, nil
			}
			return false, err
		}
		if err := tx.QueryRow(ctx,
			`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid) RETURNING id::text`,
			inv.tenantID, userID).Scan(&membershipID); err != nil {
			return false, fmt.Errorf("add the member: %w", err)
		}
	case err != nil:
		return false, fmt.Errorf("read the membership: %w", err)
	case !active:
		if deactivatedAt != nil && deactivatedAt.After(inv.createdAt) {
			return false, nil
		}
		if err := a.authn.CheckUserQuota(ctx, tx, inv.tenantID); err != nil {
			if errors.Is(err, auth.ErrQuotaExceeded) {
				return false, nil
			}
			return false, err
		}
		if _, err := tx.Exec(ctx,
			`UPDATE workspace.memberships SET active = TRUE, deactivated_at = NULL WHERE id = $1::uuid`, membershipID); err != nil {
			return false, fmt.Errorf("reactivate the member: %w", err)
		}
	}
	if inv.roleID != nil {
		if _, err := tx.Exec(ctx, `
			INSERT INTO workspace.membership_roles (membership_id, role_id)
			SELECT $1::uuid, ro.id FROM workspace.roles ro
			 WHERE ro.id = $2::uuid AND ro.tenant_id = $3::uuid AND ro.active AND ro.code NOT IN ('admin', $4::varchar)
			ON CONFLICT DO NOTHING`, membershipID, *inv.roleID, inv.tenantID, nexus.RoleRoot); err != nil {
			return false, fmt.Errorf("grant the invited role: %w", err)
		}
	}
	if _, err := tx.Exec(ctx,
		`UPDATE workspace.member_invitations SET accepted_at = now(), user_id = $2::uuid, reg_number = NULL WHERE id = $1::uuid`,
		inv.id, userID); err != nil {
		return false, fmt.Errorf("mark the invitation accepted: %w", err)
	}
	return true, nil
}

// acceptAll takes userID into every organisation holding an admitting
// invitation for reg, inside tx, and answers how many. The audit rows go last,
// in organisation order: each takes that organisation's chain lock, which is
// then held only for the commit.
func (a *Accounts) acceptAll(ctx context.Context, tx pgx.Tx, userID, reg string) (int, error) {
	if reg == "" {
		return 0, nil
	}
	may, err := userMayJoin(ctx, tx, userID)
	if err != nil || !may {
		return 0, err
	}
	open, err := lockInvitations(ctx, tx, ` AND i.reg_number = $1`, reg)
	if err != nil {
		return 0, err
	}
	joined := make([]invitation, 0, len(open))
	for _, inv := range open {
		ok, err := a.admit(ctx, tx, userID, inv)
		if err != nil {
			return 0, err
		}
		if ok {
			joined = append(joined, inv)
		}
	}
	for _, inv := range joined {
		if err := audit.RecordTx(ctx, tx, inv.tenantID, userID, "access.invitation.accept", "invitation",
			map[string]any{"invitation_id": inv.id}); err != nil {
			return 0, err
		}
	}
	return len(joined), nil
}

// acceptForPreRegistered is acceptAll in a transaction of its own, for a
// person an operator filed who is signing in for the first time. Best effort,
// as LinkEIDIdentity is: the operator's pre-registration already admits them,
// and an invitation that cannot be honoured now stays open. Nothing logged
// names the register number.
func (a *Accounts) acceptForPreRegistered(ctx context.Context, userID string, identity *kerneleid.EIDIdentity) {
	err := func() error {
		tx, err := a.db.Begin(ctx)
		if err != nil {
			return fmt.Errorf("begin: %w", err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		if _, err := a.acceptAll(ctx, tx, userID, invitationRegNumber(identity)); err != nil {
			return err
		}
		return tx.Commit(ctx)
	}()
	if err != nil {
		slog.Warn("could not accept the person's invitations; they stay open", "user_id", userID, "error", err)
	}
}

// verifiedRegNumber is the register number of the caller's own e-ID, folded,
// and only once e-ID has vouched for it (a civil id is recorded): "" for an
// account with no e-ID, or one an operator filed that has never signed in.
func (a *Accounts) verifiedRegNumber(ctx context.Context, userID string) (string, error) {
	var reg string
	err := a.db.QueryRow(ctx, `SELECT reg_number FROM registry.user_eid_identities
		WHERE user_id = $1::uuid AND civil_id IS NOT NULL AND reg_number IS NOT NULL`, userID).Scan(&reg)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("read the caller's e-ID: %w", err)
	}
	return kerneleid.FoldRegNumber(reg), nil
}

// PendingInvitations are the offers waiting for userID: invitations filed
// under their own e-ID's register number that they have not answered. Read on
// the platform path — the session cannot read its e-ID's register number, nor
// another organisation's invitations — and only by that number.
func (a *Accounts) PendingInvitations(ctx context.Context, userID string) ([]PendingInvitation, error) {
	ctx = nexus.WithoutWorkspace(ctx)
	reg, err := a.verifiedRegNumber(ctx, userID)
	if err != nil || reg == "" {
		return []PendingInvitation{}, err
	}
	rows, err := a.db.Query(ctx, `SELECT i.id::text, t.name, COALESCE(ro.name, ''), i.expires_at`+invitationsFrom+`
		  LEFT JOIN workspace.roles ro ON ro.id = i.role_id AND ro.tenant_id = i.tenant_id AND ro.active`+admitting+`
		   AND i.reg_number = $1
		 ORDER BY i.created_at DESC
		 LIMIT `+strconv.Itoa(maxInvitationsAccepted), reg)
	if err != nil {
		return nil, fmt.Errorf("read the invitations: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[PendingInvitation])
}

// AnswerInvitation is the invited person joining (accept) or declining. Only
// an invitation filed under the caller's own e-ID register number is theirs to
// answer; any other is ErrNoSuchInvitation. The answer is written on the
// inviting organisation's trail, and the register number leaves the row.
func (a *Accounts) AnswerInvitation(ctx context.Context, userID, invitationID string, accept bool) error {
	if _, err := uuid.Parse(invitationID); err != nil {
		return ErrNoSuchInvitation
	}
	ctx = nexus.WithoutWorkspace(ctx)
	reg, err := a.verifiedRegNumber(ctx, userID)
	if err != nil {
		return err
	}
	if reg == "" {
		return ErrNoSuchInvitation
	}
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	open, err := lockInvitations(ctx, tx, ` AND i.reg_number = $1 AND i.id = $2::uuid`, reg, invitationID)
	if err != nil {
		return err
	}
	if len(open) == 0 {
		return ErrNoSuchInvitation
	}
	inv := open[0]
	action := "access.invitation.decline"
	if accept {
		may, err := userMayJoin(ctx, tx, userID)
		if err != nil {
			return err
		}
		ok := false
		if may {
			if ok, err = a.admit(ctx, tx, userID, inv); err != nil {
				// The membership written by another request at the same
				// moment (a second tab): this answer is the one that lost.
				if pgerr.IsUniqueViolation(err) {
					return ErrInvitationNotAccepted
				}
				return err
			}
		}
		if !ok {
			return ErrInvitationNotAccepted
		}
		action = "access.invitation.accept"
	} else if _, err := tx.Exec(ctx,
		`UPDATE workspace.member_invitations SET declined_at = now(), user_id = $2::uuid, reg_number = NULL WHERE id = $1::uuid`,
		inv.id, userID); err != nil {
		return fmt.Errorf("decline the invitation: %w", err)
	}
	if err := audit.RecordTx(ctx, tx, inv.tenantID, userID, action, "invitation", map[string]any{"invitation_id": inv.id}); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	if accept && a.forgetGrants != nil {
		a.forgetGrants(inv.tenantID)
	}
	return nil
}
