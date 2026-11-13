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
	"regexp"
	"strings"

	"github.com/jackc/pgx/v5"

	kerneleid "github.com/gerege-systems/nexus/backend/internal/platform/eid"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// Pre-registration: a person a console operator files by register number
// before they have ever signed in.
//
// The console reaches every organisation, and naming an organisation's first
// admin is its job; it should not have to wait for that person to find the
// public site, which on a fresh install is not open yet (issue #166). The row
// it leaves is the one e-ID sign-in would have written, minus what only the e-ID
// answer knows: the register number, and the ETSI identifier built from it.
// When the person signs in with e-ID, ResolveOrProvisionEIDUser finds them by
// that register number (a row with no civil ID yet) and the e-ID link fills in
// the rest — registry.link_eid_identity already treats a matching register
// number as the same citizen.

var (
	ErrInvalidRegNumber   = errors.New("a register number is two Cyrillic letters and eight digits")
	ErrPreRegisterName    = errors.New("a name is required")
	ErrPreRegisterEmail   = errors.New("that is not an e-mail address")
	ErrPreRegisterEmailIn = errors.New("that e-mail address belongs to another account")
)

var regNumberPattern = regexp.MustCompile(`^[А-ЯЁӨҮ]{2}[0-9]{8}$`)

// NormaliseRegNumber is a register number as it is filed: trimmed, upper case.
func NormaliseRegNumber(s string) string { return strings.ToUpper(strings.TrimSpace(s)) }

// PreRegisterEIDPerson files a person under their register number. existed
// reports somebody already filed under it — signed in or pre-registered — whose
// id is returned instead. An empty e-mail gets the synthetic address e-ID
// sign-in would have used; the account has no usable password either way.
func (a *Accounts) PreRegisterEIDPerson(ctx context.Context, regNumber, name, email string) (userID string, existed bool, err error) {
	reg := NormaliseRegNumber(regNumber)
	if !regNumberPattern.MatchString(reg) {
		return "", false, ErrInvalidRegNumber
	}
	if name = strings.TrimSpace(name); name == "" {
		return "", false, ErrPreRegisterName
	}

	err = a.db.QueryRow(ctx,
		`SELECT user_id::text FROM registry.user_eid_identities WHERE reg_number = $1 OR person_etsi = $2 LIMIT 1`,
		reg, kerneleid.PersonEtsi(reg)).Scan(&userID)
	if err == nil {
		return userID, true, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return "", false, err
	}

	email = strings.ToLower(strings.TrimSpace(email))
	switch {
	case email == "":
		key := eidAccountKey()
		if key == "" {
			return "", false, errors.New("EID_ACCOUNT_KEY and EID_RP_SECRET are unset, so no account address can be made")
		}
		email = "eid+" + eidLinkingDigest(key, reg)[:32] + "@identity.invalid"
	case !strings.Contains(email, "@"):
		return "", false, ErrPreRegisterEmail
	}

	passwordHash, err := security.UnusablePasswordHash()
	if err != nil {
		return "", false, err
	}
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return "", false, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	// DO NOTHING on any conflict: the address is unique twice over (email and
	// lower(email)), and either way it is somebody else's account.
	if err = tx.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, $2, $3)
		 ON CONFLICT DO NOTHING RETURNING id::text`,
		email, passwordHash, name).Scan(&userID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", false, ErrPreRegisterEmailIn
		}
		return "", false, err
	}
	if err = writeEIDLink(ctx, tx, userID, &kerneleid.EIDIdentity{RegNumber: reg}); err != nil {
		return "", false, err
	}
	return userID, false, tx.Commit(ctx)
}

// preRegistered finds a person an operator filed by register number who has
// not signed in yet: a row with that register number and no civil ID. Only
// the register number the e-ID answer carries is asked about, and only rows
// e-ID has never filled in are found, so a signed-in citizen is never matched
// by register number alone.
func (a *Accounts) preRegistered(ctx context.Context, identity *kerneleid.EIDIdentity) (string, error) {
	reg := NormaliseRegNumber(identity.RegNumber)
	if reg == "" {
		return "", pgx.ErrNoRows
	}
	var userID string
	err := a.db.QueryRow(ctx,
		`SELECT user_id::text FROM registry.user_eid_identities WHERE reg_number = $1 AND civil_id IS NULL`,
		reg).Scan(&userID)
	return userID, err
}

// preRegistrationKey marks an account created by somebody other than the
// person: the access mode closes just-in-time provisioning, not
// pre-registration (auth/accessmode.go).
type preRegistrationKey struct{}

// ProvisionForOperator finds or creates the platform person behind a console
// operator's own e-ID and links the identity to them. It is how the console's
// owner becomes somebody an organisation can name as its first admin before
// the public site has opened (issue #166): the site cannot open without an
// organisation, and an organisation's first admin used to have to sign in to
// the site first. An operator who approved their own e-ID is pre-registering
// themselves, so the access mode does not apply. The same holds for a person
// who approves their own e-ID on the console's screen to be named an
// organisation's admin (people.handleEID). It answers the person's user id.
func (a *Accounts) ProvisionForOperator(ctx context.Context, identity *kerneleid.EIDIdentity) (string, error) {
	ctx = context.WithValue(ctx, preRegistrationKey{}, true)
	userID, _, err := a.ResolveOrProvisionEIDUser(ctx, identity)
	if err != nil {
		return "", err
	}
	return userID, a.LinkEIDIdentityStrict(ctx, userID, identity)
}

// An organisation's member invitation (access/invitations.go, migration
// 00212) is this same pre-registration, filed by an organisation's
// administrator for that organisation and carrying the role it gives. It is
// matched the way preRegistered matches — by the register number the e-ID
// answer carries — and it is what the access mode leaves open: on a private
// platform a first sign-in it matches opens the account, and the person
// becomes a member of the organisation that invited them. It never files a
// person ahead of the sign-in, so an invitation that is revoked or runs out
// leaves nothing behind that could still sign in.

// maxInvitationsAccepted bounds how many organisations one sign-in joins.
const maxInvitationsAccepted = 20

// openInvitationsSQL are the invitations a register number may accept: not
// revoked, not accepted, not expired, from an organisation.
const openInvitationsSQL = `
	SELECT i.id::text, i.tenant_id::text
	  FROM workspace.member_invitations i
	  JOIN registry.tenants t ON t.id = i.tenant_id AND t.kind = 'organisation'
	 WHERE i.reg_number = $1 AND i.revoked_at IS NULL AND i.accepted_at IS NULL AND i.expires_at > now()`

// invitationRegNumber is the register number an invitation is filed under
// (access folds it the same way), as e-ID answered it.
func invitationRegNumber(identity *kerneleid.EIDIdentity) string {
	if identity == nil {
		return ""
	}
	return kerneleid.FoldRegNumber(identity.RegNumber)
}

// invited reports whether an organisation holds an open invitation for this
// identity's register number.
func (a *Accounts) invited(ctx context.Context, identity *kerneleid.EIDIdentity) (bool, error) {
	reg := invitationRegNumber(identity)
	if reg == "" {
		return false, nil
	}
	var open bool
	if err := a.db.QueryRow(ctx, `SELECT EXISTS (`+openInvitationsSQL+`)`, reg).Scan(&open); err != nil {
		return false, fmt.Errorf("look for an invitation: %w", err)
	}
	return open, nil
}

// acceptInvitations makes the person a member of every organisation that
// invited their register number, each in a transaction of its own that ends
// with the organisation's audit row.
//
// Best effort, as LinkEIDIdentity is: the sign-in has already succeeded, and an
// invitation that cannot be accepted now — the organisation is full, the
// database hiccuped — stays open for the next sign-in rather than costing the
// person this one. Nothing logged names the register number.
func (a *Accounts) acceptInvitations(ctx context.Context, userID string, identity *kerneleid.EIDIdentity) {
	reg := invitationRegNumber(identity)
	if reg == "" {
		return
	}
	rows, err := a.db.Query(ctx, openInvitationsSQL+` ORDER BY i.created_at LIMIT $2`, reg, maxInvitationsAccepted)
	if err != nil {
		slog.Error("could not read the person's invitations", "user_id", userID, "error", err)
		return
	}
	type invitation struct{ id, tenantID string }
	open, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (invitation, error) {
		var v invitation
		err := row.Scan(&v.id, &v.tenantID)
		return v, err
	})
	if err != nil {
		slog.Error("could not read the person's invitations", "user_id", userID, "error", err)
		return
	}
	for _, inv := range open {
		if err := a.acceptInvitation(ctx, userID, inv.id); err != nil {
			slog.Warn("could not accept an invitation; it stays open",
				"user_id", userID, "tenant_id", inv.tenantID, "invitation_id", inv.id, "error", err)
		}
	}
}

// acceptInvitation is one of them: the membership (added, or reactivated,
// within the organisation's quota), the invited role when it is still one of
// the organisation's active roles and not one only the root gives, and the
// invitation marked accepted — or none of it.
func (a *Accounts) acceptInvitation(ctx context.Context, userID, invitationID string) error {
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	// Read again under a lock: revoked, accepted or expired since the list
	// was read is not accepted.
	var tenantID string
	var roleID *string
	err = tx.QueryRow(ctx, `
		SELECT tenant_id::text, role_id::text FROM workspace.member_invitations
		 WHERE id = $1::uuid AND revoked_at IS NULL AND accepted_at IS NULL AND expires_at > now()
		 FOR UPDATE`, invitationID).Scan(&tenantID, &roleID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("read the invitation: %w", err)
	}

	var membershipID string
	var active bool
	err = tx.QueryRow(ctx, `SELECT id::text, active FROM workspace.memberships WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
		tenantID, userID).Scan(&membershipID, &active)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		if err := a.authn.CheckUserQuota(ctx, tx, tenantID); err != nil {
			return err
		}
		if err := tx.QueryRow(ctx,
			`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid) RETURNING id::text`,
			tenantID, userID).Scan(&membershipID); err != nil {
			return fmt.Errorf("add the member: %w", err)
		}
	case err != nil:
		return fmt.Errorf("read the membership: %w", err)
	case !active:
		if err := a.authn.CheckUserQuota(ctx, tx, tenantID); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx,
			`UPDATE workspace.memberships SET active = TRUE, deactivated_at = NULL WHERE id = $1::uuid`, membershipID); err != nil {
			return fmt.Errorf("reactivate the member: %w", err)
		}
	}
	if roleID != nil {
		if _, err := tx.Exec(ctx, `
			INSERT INTO workspace.membership_roles (membership_id, role_id)
			SELECT $1::uuid, ro.id FROM workspace.roles ro
			 WHERE ro.id = $2::uuid AND ro.tenant_id = $3::uuid AND ro.active AND ro.code NOT IN ('admin', $4::varchar)
			ON CONFLICT DO NOTHING`, membershipID, *roleID, tenantID, nexus.RoleRoot); err != nil {
			return fmt.Errorf("grant the invited role: %w", err)
		}
	}
	if _, err := tx.Exec(ctx,
		`UPDATE workspace.member_invitations SET accepted_at = now(), user_id = $2::uuid WHERE id = $1::uuid`,
		invitationID, userID); err != nil {
		return fmt.Errorf("mark the invitation accepted: %w", err)
	}
	// Last before the commit: it takes the organisation's chain lock.
	if err := audit.RecordTx(ctx, tx, tenantID, userID, "access.invitation.accept", "invitation",
		map[string]any{"invitation_id": invitationID, "membership_id": membershipID}); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
