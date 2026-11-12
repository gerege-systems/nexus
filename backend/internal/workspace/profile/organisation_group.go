/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * nexus.OrganisationGroup: the confirmed parent link, read for an app.
 *
 * On the platform path, deliberately. Each organisation's profile is its own
 * row under tenant_isolation, so bound to the caller's organisation the parent
 * would find no children (their rows are theirs) and a child could not read
 * its parent's membership of anything. The login role reads all three tables
 * through its platform_path policies, and what makes that safe is decided
 * here, before the query and inside it: whose session this is comes from the
 * context the platform's middleware wrote, never from an argument.
 */

package profile

import (
	"context"
	"errors"
	"fmt"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// AsOrganisationGroup is the adapter the plane provides.
func AsOrganisationGroup(db *pgxpool.Pool) nexus.OrganisationGroup { return organisationGroup{db} }

type organisationGroup struct{ db *pgxpool.Pool }

// actingIn is workspaceID as PostgreSQL will read it, once it is established
// that it is the organisation ctx is acting in.
func actingIn(ctx context.Context, workspaceID string) (string, error) {
	active, err := nexus.WorkspaceID(ctx)
	if err != nil {
		return "", err
	}
	if workspaceID != active {
		return "", nexus.ErrForbidden
	}
	// A session's organisation is a uuid; anything else is no organisation's.
	parsed, err := uuid.Parse(workspaceID)
	if err != nil {
		return "", nexus.ErrForbidden
	}
	return parsed.String(), nil
}

func (g organisationGroup) Parent(ctx context.Context, workspaceID string) (nexus.GroupOrganisation, bool, error) {
	id, err := actingIn(ctx, workspaceID)
	if err != nil {
		return nexus.GroupOrganisation{}, false, err
	}
	var parent nexus.GroupOrganisation
	err = g.db.QueryRow(nexus.WithoutWorkspace(ctx),
		`SELECT p.id::text, p.name
		   FROM workspace.tenant_profiles tp
		   JOIN registry.tenants p ON p.id = tp.parent_tenant_id
		  WHERE tp.tenant_id = $1::uuid
		    AND tp.parent_confirmed_at IS NOT NULL
		    AND p.suspended_at IS NULL AND p.deletion_scheduled_at IS NULL`,
		id).Scan(&parent.ID, &parent.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		return nexus.GroupOrganisation{}, false, nil
	}
	if err != nil {
		return nexus.GroupOrganisation{}, false, fmt.Errorf("read the parent organisation: %w", err)
	}
	return parent, true, nil
}

// Children is one statement that answers two questions, so that the second
// cannot be asked without the first. The membership row is what the children
// hang from: no active membership, no row at all, and that is the refusal; a
// member of an organisation with no children gets one row of NULLs, which is
// the empty list.
func (g organisationGroup) Children(ctx context.Context, parentWorkspaceID string) ([]nexus.GroupOrganisation, error) {
	id, err := actingIn(ctx, parentWorkspaceID)
	if err != nil {
		return nil, err
	}
	claims, err := nexus.UserFromContext(ctx)
	if err != nil {
		return nil, nexus.ErrForbidden
	}
	caller, err := uuid.Parse(claims.UserID)
	if err != nil {
		return nil, nexus.ErrForbidden
	}
	rows, err := g.db.Query(nexus.WithoutWorkspace(ctx),
		`SELECT c.id::text, c.name, c.kind
		   FROM workspace.memberships m
		   LEFT JOIN LATERAL (
		         SELECT t.id, t.name, t.kind
		           FROM workspace.tenant_profiles tp
		           JOIN registry.tenants t ON t.id = tp.tenant_id
		          WHERE tp.parent_tenant_id = m.tenant_id
		            AND tp.parent_confirmed_at IS NOT NULL
		            AND t.suspended_at IS NULL AND t.deletion_scheduled_at IS NULL
		          ORDER BY t.name, t.id
		          LIMIT $3::integer
		        ) c ON TRUE
		  WHERE m.tenant_id = $1::uuid AND m.user_id = $2::uuid AND m.active
		  ORDER BY c.name, c.id`,
		id, caller.String(), nexus.OrganisationChildrenLimit)
	if err != nil {
		return nil, fmt.Errorf("list the child organisations: %w", err)
	}
	type row struct{ id, name, kind *string }
	found, err := pgx.CollectRows(rows, func(r pgx.CollectableRow) (row, error) {
		var one row
		err := r.Scan(&one.id, &one.name, &one.kind)
		return one, err
	})
	if err != nil {
		return nil, fmt.Errorf("list the child organisations: %w", err)
	}
	if len(found) == 0 {
		return nil, nexus.ErrForbidden
	}
	children := make([]nexus.GroupOrganisation, 0, len(found))
	for _, one := range found {
		if one.id == nil {
			continue
		}
		children = append(children, nexus.GroupOrganisation{ID: *one.id, Name: *one.name, Kind: *one.kind})
	}
	return children, nil
}

// Compile-time proof that the adapter answers the contract.
var _ nexus.OrganisationGroup = organisationGroup{}
