/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/observability"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Deps are what this screen needs of the deployment. The console core is
// separate: it decides who is asking and records what they did, and every
// screen holds the same one.
type Deps struct {
	// Observability holds what the last fetch did, which is what these three
	// routes answer with.
	Observability *observability.Service
	SyncCatalog   func(ctx context.Context) (bool, error)
	// DB reads and decides operator.packages.
	DB *pgxpool.Pool
}

// Service is this screen.
type Service struct {
	op *operator.Console
	// observability holds what the last fetch did, which is what two of these
	// three routes answer with.
	observability *observability.Service
	syncCatalogFn func(ctx context.Context) (bool, error)
	db            *pgxpool.Pool
}

// New builds it. It performs no I/O.
func New(op *operator.Console, deps Deps) *Service {
	return &Service{op: op, observability: deps.Observability, syncCatalogFn: deps.SyncCatalog, db: deps.DB}
}
