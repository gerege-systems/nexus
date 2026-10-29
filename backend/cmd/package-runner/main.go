/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * package-runner runs package apps beside the platform (docs/PACKAGES.md).
 * It is the only process with the Docker socket and the database owner's
 * credentials; the API never touches either.
 */
package main

import (
	"context"
	"errors"
	"log/slog"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/packagerunner"
)

func main() {
	if err := run(); err != nil {
		slog.Error("package-runner stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	secret := os.Getenv("PACKAGE_SECRET")
	if len(secret) < 32 {
		return errors.New("PACKAGE_SECRET must be at least 32 characters")
	}
	issuer := envOr("PACKAGE_ISSUER", os.Getenv("SSO_ISSUER"))
	network := os.Getenv("PACKAGE_NETWORK")
	if issuer == "" || network == "" || os.Getenv("DATABASE_URL") == "" {
		return errors.New("DATABASE_URL, PACKAGE_NETWORK and PACKAGE_ISSUER (or SSO_ISSUER) are required")
	}
	interval, err := time.ParseDuration(envOr("PACKAGE_RECONCILE_INTERVAL", "15s"))
	if err != nil {
		return err
	}
	db, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer db.Close()

	r := &packagerunner.Runner{
		DB: db,
		Engine: packagerunner.NewDocker(envOr("DOCKER_SOCKET", "/var/run/docker.sock"),
			os.Getenv("PACKAGE_REGISTRY_USER"), os.Getenv("PACKAGE_REGISTRY_TOKEN")),
		Network: network,
		Issuer:  issuer,
		JWKSURL: os.Getenv("PACKAGE_JWKS_URL"),
		Secret:  []byte(secret),
		DBHost:  os.Getenv("PACKAGE_DB_HOST"),
		// Comma separated image prefixes; the platform's own registry unless set.
		Registries: strings.Split(envOr("PACKAGE_REGISTRIES", "ghcr.io/gerege-systems/"), ","),
	}
	slog.Info("package-runner started", "network", network, "interval", interval)
	for {
		if err := r.Reconcile(ctx); err != nil {
			slog.Error("could not read the packages", "error", err)
		}
		select {
		case <-ctx.Done():
			return nil
		case <-time.After(interval):
		}
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
