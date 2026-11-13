/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package directory answers who belongs to an organisation, for modules.
//
// The queries were in domain/organisation/postgres, which is to say a module
// was reading `users`, `memberships`, `roles`, `membership_roles` and `tenants`
// with its own SQL. Those are the platform's most careful tables — a query that
// forgets a tenant clause on `memberships` hands one organisation the names of
// another's staff — and a module reading them is a dependency on the platform's
// schema that no compiler sees.
//
// So the SQL lives here, beside the tables, and modules ask nexus.Directory.
package directory

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// New builds the directory over the platform's pool.
//
// Every query is bound to the caller's organisation by dbguard before it runs,
// so the tenant arguments here narrow a set the row-level policy has already
// closed — belt and braces, in the order that leaves the braces load-bearing.
func New(db *pgxpool.Pool) nexus.Directory { return store{db} }

type store struct{ db *pgxpool.Pool }

func (s store) People(ctx context.Context, tenantIDs []string) ([]nexus.DirectoryPerson, error) {
	rows, err := s.db.Query(ctx,
		`SELECT ms.id::text, u.id::text, u.name, u.email, u.phone,
		        ms.active, u.is_admin, ms.created_at::text,
		        COALESCE(ARRAY_AGG(r.code) FILTER (WHERE r.code IS NOT NULL), '{}'),
		        ms.tenant_id::text, tn.name
		   FROM workspace.memberships ms
		   JOIN registry.users u ON u.id = ms.user_id
		   JOIN registry.tenants tn ON tn.id = ms.tenant_id
		   LEFT JOIN workspace.membership_roles mr ON mr.membership_id = ms.id
		   LEFT JOIN workspace.roles r ON r.id = mr.role_id
		  WHERE ms.tenant_id = ANY($1::uuid[])
		  GROUP BY ms.id, u.id, tn.name
		  ORDER BY tn.name, ms.active DESC, u.name
		  LIMIT $2`, tenantIDs, nexus.DirectoryPeopleLimit)
	if err != nil {
		return nil, fmt.Errorf("read the directory: %w", err)
	}
	people, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (nexus.DirectoryPerson, error) {
		var person nexus.DirectoryPerson
		err := row.Scan(&person.MembershipID, &person.UserID, &person.Name,
			&person.Email, &person.Phone, &person.Active, &person.IsAdmin,
			&person.JoinedAt, &person.Roles, &person.WorkspaceID, &person.WorkspaceName)
		return person, err
	})
	if err != nil {
		return nil, fmt.Errorf("read the directory: %w", err)
	}
	return people, nil
}

func (s store) Membership(ctx context.Context, tenantID, membershipID string) (nexus.DirectoryMembership, error) {
	var found nexus.DirectoryMembership
	err := s.db.QueryRow(ctx,
		`SELECT ms.user_id::text, u.is_admin, ms.active
		   FROM workspace.memberships ms JOIN registry.users u ON u.id = ms.user_id
		  WHERE ms.id = $1 AND ms.tenant_id = $2`,
		membershipID, tenantID).Scan(&found.UserID, &found.IsAdmin, &found.Active)
	if err != nil {
		return nexus.DirectoryMembership{}, fmt.Errorf("read the membership: %w", err)
	}
	return found, nil
}

// NewMemberCheck builds nexus.MemberCheck over the platform's pool, bound by
// dbguard like New.
func NewMemberCheck(db *pgxpool.Pool) nexus.MemberCheck { return store{db} }

// IsActiveMember is one lookup on the (tenant_id, user_id) unique index. An id
// that is not a uuid is nobody, and answered as such rather than sent to the
// database to fail on.
func (s store) IsActiveMember(ctx context.Context, tenantID, userID string) (bool, error) {
	if _, err := uuid.Parse(tenantID); err != nil {
		return false, nil //nolint:nilerr // not a uuid: nobody, which is an answer, not a failure
	}
	if _, err := uuid.Parse(userID); err != nil {
		return false, nil //nolint:nilerr // not a uuid: nobody, which is an answer, not a failure
	}
	var active bool
	err := s.db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM workspace.memberships
		                 WHERE tenant_id = $1::uuid AND user_id = $2::uuid AND active)`,
		tenantID, userID).Scan(&active)
	if err != nil {
		return false, fmt.Errorf("check the membership: %w", err)
	}
	return active, nil
}

func (s store) CountAdmins(ctx context.Context, tenantID, exceptMembershipID string) (int, error) {
	var count int
	err := s.db.QueryRow(ctx,
		`SELECT count(*) FROM workspace.memberships ms
		   JOIN registry.users u ON u.id = ms.user_id
		  WHERE ms.tenant_id = $1 AND ms.active AND u.is_admin AND ms.id <> $2`,
		tenantID, exceptMembershipID).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("count the administrators: %w", err)
	}
	return count, nil
}

// SetActive switches a membership on or off. Switching it off ends the person's
// sessions in that organisation in the same statement: a deactivation that
// waited for the session to expire would leave somebody who has been let go
// working for up to twelve hours. Sessions elsewhere are untouched — the
// organisation's say reaches only its own — and session.Resolve drops the
// organisation from any wider read set on the next request.
//
// Switching it off also revokes the organisation's open invitations for that
// person (workspace.member_invitations, 00212), in the same transaction: an
// invitation written before the deactivation must not bring them back at their
// next sign-in. The match is by the register number of the person's e-ID, which
// the organisation's session may not read, so it is
// workspace.revoke_member_invitations_of's — bound to the session's own
// organisation and to a membership that is switched off.
func (s store) SetActive(ctx context.Context, tenantID, membershipID string, active bool) (bool, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return false, fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	var userID string
	err = tx.QueryRow(ctx,
		`WITH changed AS (
		    UPDATE workspace.memberships SET active = $3::boolean,
		           deactivated_at = CASE WHEN $3::boolean THEN NULL ELSE NOW() END
		     WHERE id = $1 AND tenant_id = $2
		    RETURNING user_id, tenant_id
		), revoked AS (
		    UPDATE workspace.sessions s SET revoked_at = NOW()
		      FROM changed c
		     WHERE NOT $3::boolean AND s.user_id = c.user_id AND s.tenant_id = c.tenant_id
		       AND s.revoked_at IS NULL
		)
		SELECT user_id::text FROM changed`, membershipID, tenantID, active).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("change the membership: %w", err)
	}
	if !active {
		if err := revokeInvitationsOf(ctx, tx, membershipID); err != nil {
			return false, fmt.Errorf("revoke the person's invitations: %w", err)
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return false, fmt.Errorf("change the membership: %w", err)
	}
	return true, nil
}

// revokeOnPlatformPath is revoke_member_invitations_of's statement for a
// caller on the platform path (an app's job, a sweep), which the login role's
// platform_path policy admits and the function's grant does not.
const revokeOnPlatformPath = `
	UPDATE workspace.member_invitations i SET revoked_at = NOW(), reg_number = NULL
	  FROM workspace.memberships m
	 WHERE m.id = $1::uuid AND NOT m.active AND i.tenant_id = m.tenant_id
	   AND i.revoked_at IS NULL AND i.accepted_at IS NULL AND i.declined_at IS NULL
	   AND i.reg_number IN (SELECT translate(upper(btrim(e.reg_number)), 'ABCEHKMOPTXY', 'АВСЕНКМОРТХУ')
	                          FROM registry.user_eid_identities e
	                         WHERE e.user_id = m.user_id AND e.reg_number IS NOT NULL)`

// revokeInvitationsOf revokes a switched-off member's open invitations in
// that organisation, inside tx, by the role tx is bound to (dbguard): a
// request in the organisation through the session-bound definer, the platform
// path with a plain update. Any other role (the console's operator) holds
// neither, and the deactivation stands without it — an invitation never brings
// back a membership switched off after it was written (accounts.admit).
func revokeInvitationsOf(ctx context.Context, tx pgx.Tx, membershipID string) error {
	var role string
	if err := tx.QueryRow(ctx, `SELECT coalesce(current_setting('role', true), 'none')`).Scan(&role); err != nil {
		return err
	}
	var err error
	switch role {
	case dbguard.TenantRole:
		_, err = tx.Exec(ctx, `SELECT workspace.revoke_member_invitations_of($1::uuid)`, membershipID)
	case "none":
		_, err = tx.Exec(ctx, revokeOnPlatformPath, membershipID)
	}
	return err
}

// ErrNoSuchMembership is what a caller gets when the organisation has no such
// row. Kept as pgx's own sentinel rather than wrapped into a new one: a caller
// that wants to tell "not found" from "the database is down" already compares
// against it, and inventing a second name for the same condition is how two
// halves of a codebase come to disagree about which one means what.
var ErrNoSuchMembership = pgx.ErrNoRows
