/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package support is the help desk's services — unlocking a person, ending
// their sessions, and handing them a link back in — used by the console's
// other screens. It has no screen or routes of its own.
package support

import (
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/mailrail"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Deps are what this screen needs of the deployment. The console core is
// separate: it decides who is asking and records what they did, and every
// screen holds the same one.
type Deps struct {
	DB   *pgxpool.Pool
	Mail mailrail.Sender
}

// Service is this screen.
type Service struct {
	op   *operator.Console
	db   *pgxpool.Pool
	mail mailrail.Sender
}

// New builds it. It performs no I/O.
func New(op *operator.Console, deps Deps) *Service {
	return &Service{op: op, db: deps.DB, mail: deps.Mail}
}
