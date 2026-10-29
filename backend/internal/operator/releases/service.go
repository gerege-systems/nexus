/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package releases is what has been shipped: the deploy workflow, and the core
// update a distribution takes from this repository (GitHub or GitLab). It was
// half of internal/operator/backup until the split; platform_backups and the
// restore test stayed there, as internal/operator/backups.
//
// It stands on internal/operator/operator, which decides who is asking and
// records what they did; nothing in this plane stands on this package.
package releases

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Service is this screen.
type Service struct {
	op *operator.Console

	// github is how this screen talks to GitHub — and to GitLab, whose address
	// is CORE_SYNC_GITLAB_URL — and githubAPI where: fields rather than
	// constants so a test can stand a fake GitHub in front of it.
	github    *http.Client
	githubAPI string
	updates   updatesCache
}

// New builds it. It performs no I/O.
func New(op *operator.Console) *Service {
	return &Service{
		op:        op,
		github:    &http.Client{Timeout: 30 * time.Second},
		githubAPI: "https://api.github.com",
	}
}

// refusals are this screen's own answers, checked before the console's.
// Logged ones wrap an upstream's response, which the operator is not shown.
var refusals = []operator.Refuse{
	{Err: ErrDeployNotConfigured, Status: http.StatusBadRequest},
	{Err: ErrDeployRefused, Status: http.StatusBadRequest, Logged: true},
	{Err: ErrUpdatesNotConfigured, Status: http.StatusBadRequest},
	{Err: ErrNotThePendingUpdate, Status: http.StatusConflict},
	{Err: ErrUpdateNotGreen, Status: http.StatusConflict},
	{Err: ErrNothingToPrepare, Status: http.StatusConflict},
	{Err: ErrPrepareUnsupported, Status: http.StatusBadRequest},
	{Err: ErrGitHubUnavailable, Status: http.StatusBadGateway, Logged: true},
	{Err: ErrGitLabUnavailable, Status: http.StatusBadGateway, Logged: true},
	{Err: ErrPipelineRefused, Status: http.StatusBadRequest, Logged: true},
}

// Routes are this screen's, mounted on the console's signed-in group. The
// capability each one asks for is the decision about who may see or do it.
func (s *Service) Routes(r chi.Router) {
	r.With(s.op.RequireCapability(operator.CapDeploy)).
		Post("/deploy", s.handleDeploy)
	// The core update merges a pull request that ships to production, so it
	// asks for what the deployment asks for.
	r.With(s.op.RequireCapability(operator.CapDeploy)).
		Post("/updates/apply", s.handleApplyUpdate)
	r.With(s.op.RequireCapability(operator.CapDeploy)).
		Post("/updates/prepare", s.handlePrepareUpdate)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).
		Get("/updates", s.handleUpdates)
}
