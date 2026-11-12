/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"slices"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

// ErrLastAdministrator is taking `admin` from the only person who holds it.
var ErrLastAdministrator = errors.New("the organisation must keep at least one administrator")

// ErrRootRole is giving or taking `root`, which belongs to the director who
// founded the organisation (migration 00194). Transferring it is not done here.
var ErrRootRole = errors.New("the root role belongs to the director who founded the organisation")

// SetMemberRoles replaces what somebody may do inside an organisation.
//
// The same rules as the organisation's own access screen, so the two cannot
// disagree about what an organisation may look like: the set given is the set
// they hold afterwards, every code must be one of the organisation's active
// roles, and the last administrator cannot be taken away — an organisation
// nobody can administer is one only this console can reach.
func (s *Service) SetMemberRoles(ctx context.Context, sess operator.Session, tenantID, userID, reason string, roleCodes []string) error {
	roleCodes = uniqueCodes(roleCodes)
	// Filled inside the transaction: the audit row is written after fn, and a
	// "before" read ahead of the lock could already be out of date.
	before := map[string]any{"user_id": userID}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.member.roles",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     reason,
		Before:     before,
		After:      map[string]any{"user_id": userID, "roles": roleCodes},
	}, func(ctx context.Context, tx pgx.Tx) error {
		// Lock order, the same on both planes: the organisation's role
		// assignments (this advisory lock) first, its registry.tenants row
		// second. The organisation's own access screen takes this lock before
		// it changes a member's roles (workspace/access/handlers.go,
		// adminSetLockSQL — the key is spelled the same there) and only then
		// touches the tenant row, through the key its access_change_events
		// row holds on it. Taken the other way round here, an operator and an
		// administrator changing roles in one organisation at the same moment
		// each held what the other waited for.
		if _, err := tx.Exec(ctx,
			`SELECT pg_advisory_xact_lock(hashtextextended('access.admins:' || $1::uuid::text, 0))`,
			tenantID); err != nil {
			if operator.IsInvalidUUID(err) {
				return operator.ErrTenantNotFound
			}
			return fmt.Errorf("lock the organisation's role assignments: %w", err)
		}
		// One console change to an organisation's roles at a time, so two of
		// them cannot each see the other as the remaining administrator.
		if _, err := tx.Exec(ctx,
			`SELECT 1 FROM registry.tenants WHERE id = $1::uuid FOR UPDATE`, tenantID); err != nil {
			if operator.IsInvalidUUID(err) {
				return operator.ErrTenantNotFound
			}
			return fmt.Errorf("lock the organisation: %w", err)
		}
		var membershipID string
		err := tx.QueryRow(ctx,
			`SELECT id::text FROM workspace.memberships WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
			tenantID, userID).Scan(&membershipID)
		if errors.Is(err, pgx.ErrNoRows) {
			return operator.ErrNotAMember
		}
		if err != nil {
			if operator.IsInvalidUUID(err) {
				return operator.ErrNotAMember
			}
			return fmt.Errorf("find the membership: %w", err)
		}
		held, err := memberRoles(ctx, tx, membershipID)
		if err != nil {
			return err
		}
		before["roles"] = held
		if slices.Contains(held, "root") != slices.Contains(roleCodes, "root") {
			return ErrRootRole
		}

		var known int
		if err := tx.QueryRow(ctx,
			`SELECT count(*) FROM workspace.roles
			  WHERE tenant_id = $1::uuid AND active AND code = ANY($2::text[])`,
			tenantID, roleCodes).Scan(&known); err != nil {
			return fmt.Errorf("check the roles: %w", err)
		}
		if known != len(roleCodes) {
			return ErrUnknownRole
		}

		// Losing admin is only refused when nobody else can act as one: an
		// active membership holding the role. A deactivated administrator
		// cannot sign in to the organisation, so they do not count.
		var othersAdmin bool
		if err := tx.QueryRow(ctx,
			`SELECT EXISTS (
			     SELECT 1 FROM workspace.membership_roles mr
			       JOIN workspace.roles r ON r.id = mr.role_id
			       JOIN workspace.memberships m ON m.id = mr.membership_id
			      WHERE r.tenant_id = $1::uuid AND r.code = 'admin' AND r.active
			        AND m.tenant_id = r.tenant_id AND m.active
			        AND mr.membership_id <> $2::uuid)`,
			tenantID, membershipID).Scan(&othersAdmin); err != nil {
			return fmt.Errorf("check the other administrators: %w", err)
		}
		if slices.Contains(held, "admin") && !othersAdmin && !slices.Contains(roleCodes, "admin") {
			return ErrLastAdministrator
		}

		if _, err := tx.Exec(ctx,
			`DELETE FROM workspace.membership_roles WHERE membership_id = $1::uuid`, membershipID); err != nil {
			return fmt.Errorf("clear the roles: %w", err)
		}
		if _, err := tx.Exec(ctx,
			`INSERT INTO workspace.membership_roles (membership_id, role_id)
			 SELECT $1::uuid, id FROM workspace.roles
			  WHERE tenant_id = $2::uuid AND active AND code = ANY($3::text[])`,
			membershipID, tenantID, roleCodes); err != nil {
			return fmt.Errorf("grant the roles: %w", err)
		}
		return nil
	})
}

// memberRoles is what a membership holds now.
func memberRoles(ctx context.Context, tx pgx.Tx, membershipID string) ([]string, error) {
	rows, err := tx.Query(ctx,
		`SELECT r.code FROM workspace.membership_roles mr
		   JOIN workspace.roles r ON r.id = mr.role_id
		  WHERE mr.membership_id = $1::uuid
		  ORDER BY r.code`, membershipID)
	if err != nil {
		return nil, fmt.Errorf("read the member's roles: %w", err)
	}
	codes, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("read the member's roles: %w", err)
	}
	return codes, nil
}

func (s *Service) handleSetMemberRoles(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		Roles  []string `json:"roles"`
		Reason string   `json:"reason"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	tenantID := chi.URLParam(r, "id")
	if err := s.SetMemberRoles(r.Context(), sess, tenantID, chi.URLParam(r, "userID"), body.Reason, body.Roles); err != nil {
		operator.Fail(w, err, "could not change the person's roles", refusals...)
		return
	}
	s.changed(tenantID)
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "updated"})
}
