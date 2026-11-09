/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/console/observability"
	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	manifest "github.com/gerege-systems/nexus/backend/pkg/catalog"
)

// Deps are what this screen needs of the deployment. The console core is
// separate: it decides who is asking and records what they did, and every
// screen holds the same one.
type Deps struct {
	// Observability holds what the last fetch did, which is what these three
	// routes answer with.
	Observability *observability.Service
	SyncCatalog   func(ctx context.Context) (bool, error)
	// DB reads and decides operator.packages and registry.local_apps.
	DB *pgxpool.Pool
	// Catalog is the global catalogue the sync holds, which the local App
	// Store is picked from.
	Catalog func(ctx context.Context) ([]manifest.CatalogApp, error)
	// AppsChanged drops the tenant plane's cached gates after an app's
	// audience changed (audience.go). Nil does nothing.
	AppsChanged func()
	// CoreAppsChanged installs the core apps after the list changed (audience.go). Nil does nothing.
	CoreAppsChanged func()
}

// Service is this screen.
type Service struct {
	op *operator.Console
	// observability holds what the last fetch did, which is what two of these
	// three routes answer with.
	observability *observability.Service
	syncCatalogFn func(ctx context.Context) (bool, error)
	db            *pgxpool.Pool
	catalogFn     func(ctx context.Context) ([]manifest.CatalogApp, error)
	appsChanged   func()
	coreChanged   func()
}

// New builds it. It performs no I/O.
func New(op *operator.Console, deps Deps) *Service {
	if deps.Catalog == nil {
		deps.Catalog = func(context.Context) ([]manifest.CatalogApp, error) { return nil, nil }
	}
	if deps.AppsChanged == nil {
		deps.AppsChanged = func() {}
	}
	if deps.CoreAppsChanged == nil {
		deps.CoreAppsChanged = func() {}
	}
	return &Service{op: op, observability: deps.Observability, syncCatalogFn: deps.SyncCatalog, db: deps.DB,
		catalogFn: deps.Catalog, appsChanged: deps.AppsChanged, coreChanged: deps.CoreAppsChanged}
}
