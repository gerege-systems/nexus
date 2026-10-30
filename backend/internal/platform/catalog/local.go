/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"

	manifest "github.com/gerege-systems/nexus/backend/pkg/catalog"
)

// The local App Store.
//
// The catalogue the registry serves is global: every app of every deployment.
// What this deployment's stores offer is the part of it an operator added
// (registry.local_apps, migration 00171), plus what ships with the deployment:
// an app compiled into this binary needs no row, because it is already here.
// Both planes read the list — the organisation's store and the console's — so
// it lives on the floor beneath them.

// The two kinds of local app. A label for the console's filter: which store
// shows an app is still decided by the manifest's surfaces.
const (
	KindConsole      = "console"
	KindOrganisation = "organisation"
)

// Kind is the store an app belongs to: console when its only screens are the
// console's, organisation for anything with a workspace or person surface — an
// app on both sides is an organisation's first, since that is where its users
// are.
func Kind(m manifest.Manifest) string {
	if m.HasSurface(manifest.SurfaceConsole) &&
		!m.HasSurface(manifest.SurfaceWorkspace) && !m.HasSurface(manifest.SurfacePerson) {
		return KindConsole
	}
	return KindOrganisation
}

// Querier is the one method LocalApps needs: a pool, or a transaction.
type Querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

// LocalApps is registry.local_apps: app id → kind. The caller's context decides
// the role it is read as.
func LocalApps(ctx context.Context, db Querier) (map[string]string, error) {
	rows, err := db.Query(ctx, `SELECT app_id, kind FROM registry.local_apps`)
	if err != nil {
		return nil, fmt.Errorf("read the local App Store: %w", err)
	}
	defer rows.Close()
	out := map[string]string{}
	for rows.Next() {
		var id, kind string
		if err := rows.Scan(&id, &kind); err != nil {
			return nil, fmt.Errorf("read the local App Store: %w", err)
		}
		out[id] = kind
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read the local App Store: %w", err)
	}
	return out, nil
}
