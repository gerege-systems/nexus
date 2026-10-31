/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// Who may use an app.
//
// The console keeps an app to some organisations and people
// (registry.app_audience, migration 00174). An app with no row is open to
// everyone; a row closes it to every organisation and every person it does not
// list. For an organisation it is part of allowedSQL and allowance, beside the
// organisation's own allowed list; for a person, personAudienceSQL and
// closedToPerson. Installations and data are left alone either way.

// ErrAppClosedToPerson is an install or enable of an app the console keeps from
// this person.
var ErrAppClosedToPerson = errors.New("this app is not open to you")

// errClosedToPersonMessage is what the person store answers with 403.
const errClosedToPersonMessage = "this app is not open to you; the platform operator decides who may use it"

// orgAudienceSQL is true when the app in appColumn is open to the tenant in
// tenantColumn. Both are column references or placeholders written in this
// package, never input.
func orgAudienceSQL(tenantColumn, appColumn string) string {
	return `NOT EXISTS (SELECT 1 FROM registry.app_audience aud
	                     WHERE aud.app_id = ` + appColumn + `
	                       AND NOT ((` + tenantColumn + `)::uuid = ANY(aud.tenant_ids)))`
}

// personAudienceSQL is the same for the person in userColumn.
func personAudienceSQL(userColumn, appColumn string) string {
	return `NOT EXISTS (SELECT 1 FROM registry.app_audience aud
	                     WHERE aud.app_id = ` + appColumn + `
	                       AND NOT ((` + userColumn + `)::uuid = ANY(aud.user_ids)))`
}

// closedTo is the apps the console keeps from one organisation (column
// tenant_ids) or one person (user_ids).
func (ai *AppInstaller) closedTo(ctx context.Context, column, id string) (map[string]bool, error) {
	rows, err := ai.db.Query(ctx,
		`SELECT app_id FROM registry.app_audience WHERE NOT ($1::uuid = ANY(`+column+`))`, id)
	if err != nil {
		return nil, fmt.Errorf("read the apps closed to %s: %w", column, err)
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, err
	}
	closed := make(map[string]bool, len(ids))
	for _, appID := range ids {
		closed[appID] = true
	}
	return closed, nil
}

// closedToPerson is the apps the console keeps from this person.
func (ai *AppInstaller) closedToPerson(ctx context.Context, userID string) (map[string]bool, error) {
	if userID == "" {
		return nil, nil
	}
	return ai.closedTo(ctx, "user_ids", userID)
}

// requireOpenToPerson refuses an app the console keeps from this person.
func (ai *AppInstaller) requireOpenToPerson(ctx context.Context, userID, appID string) error {
	closed, err := ai.closedToPerson(ctx, userID)
	if err != nil {
		return err
	}
	if closed[appID] {
		return fmt.Errorf("%w: %s", ErrAppClosedToPerson, appID)
	}
	return nil
}
