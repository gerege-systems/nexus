/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * nexus.Organisations on the caller's own role: listed organisations are readable
 * to any role because of the organisations_are_read_across policy, so the lookup
 * needs no tenant or person binding and works from either.
 */

package person

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// AsOrganisations is the adapter the plane provides.
func AsOrganisations(s *Store) nexus.Organisations { return orgLookup{s} }

type orgLookup struct{ s *Store }

func (o orgLookup) one(ctx context.Context, col, val string) (nexus.Organisation, error) {
	var r nexus.Organisation
	err := o.s.db.QueryRow(ctx, `SELECT t.id::text, t.slug, t.name FROM registry.tenants t
		 WHERE `+listedOrganisation+` AND `+col+` = $1`, val).Scan(&r.ID, &r.Slug, &r.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		return r, nexus.ErrListedOrganisationNotFound
	}
	if err != nil {
		return r, fmt.Errorf("look up an organisation: %w", err)
	}
	return r, nil
}

func (o orgLookup) Find(ctx context.Context, slug string) (nexus.Organisation, error) {
	return o.one(ctx, "t.slug", slug)
}

// ByID checks the id first so a malformed one is "not found", not a cast error.
func (o orgLookup) ByID(ctx context.Context, id string) (nexus.Organisation, error) {
	if _, err := uuid.Parse(id); err != nil {
		return nexus.Organisation{}, nexus.ErrListedOrganisationNotFound
	}
	return o.one(ctx, "t.id", id)
}

func (o orgLookup) Search(ctx context.Context, q string, limit int) ([]nexus.Organisation, error) {
	if limit < 1 || limit > 50 {
		limit = 50
	}
	rows, err := o.s.db.Query(ctx, `SELECT t.id::text, t.slug, t.name FROM registry.tenants t
		 WHERE `+listedOrganisation+`
		   AND ($1 = '' OR t.name ILIKE '%' || $1 || '%' OR t.slug ILIKE '%' || $1 || '%')
		 ORDER BY t.name LIMIT $2`, strings.TrimSpace(q), limit)
	if err != nil {
		return nil, fmt.Errorf("search organisations: %w", err)
	}
	defer rows.Close()
	found := make([]nexus.Organisation, 0, 16)
	for rows.Next() {
		var r nexus.Organisation
		if err := rows.Scan(&r.ID, &r.Slug, &r.Name); err != nil {
			return nil, fmt.Errorf("read an organisation: %w", err)
		}
		found = append(found, r)
	}
	return found, rows.Err()
}
