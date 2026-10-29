/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operators

import (
	"net/http"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/security"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
	"golang.org/x/time/rate"
)

// Deps are what this screen needs of the deployment.
type Deps struct {
	DB *pgxpool.Pool
	// Redis counts the password budget across replicas; nil keeps it per
	// process.
	Redis *redis.Client
}

// Service is this screen.
type Service struct {
	op *operator.Console
	db *pgxpool.Pool
	// passwordLimit bounds /me/password: five, then one every twelve seconds
	// per address — the console's sign-in budget, as its own bucket, shared
	// across blue and green when Redis is there.
	passwordLimit func(http.Handler) http.Handler
}

// New builds it. It performs no I/O.
func New(op *operator.Console, deps Deps) *Service {
	return &Service{op: op, db: deps.DB,
		passwordLimit: security.SharedRateLimitMiddleware(security.NewIPRateLimiter(rate.Every(12*time.Second), 5),
			security.NewSharedLimiter(deps.Redis, "console-password", 5, time.Minute))}
}
