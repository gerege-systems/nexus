/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package catalog is the console's view of the app catalogue: where it came
// from, when it was last fetched, and asking for it again.
//
// It stands on internal/console/operator, which decides who is asking and
// records what they did; nothing in this plane stands on this package.
package catalog

import (
	"context"
	"errors"
	"net/http"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	appcatalog "github.com/gerege-systems/nexus/backend/internal/platform/catalog"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/go-chi/chi/v5"
)

// noRegistry is what a sync is told on a deployment with no registry.
const noRegistry = "this deployment reads its app catalog from a file; there is no registry to sync with"

func (s *Service) handleCatalogStatusRoute(w http.ResponseWriter, r *http.Request) {
	status := s.observability.CatalogStatus(r.Context())
	httpx.JSON(w, http.StatusOK, status)
}

func (s *Service) handleCatalogOverviewRoute(w http.ResponseWriter, r *http.Request) {
	status := s.observability.CatalogStatus(r.Context())
	httpx.JSON(w, http.StatusOK, map[string]any{
		"catalog":  status,
		"platform": s.observability.Version(r.Context()),
	})
}

func (s *Service) handleCatalogSyncRoute(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body operator.Reasoned
	if !operator.Decode(w, r, &body) {
		return
	}
	if len(body.Reason) > 500 {
		httpx.Error(w, http.StatusBadRequest, "reason must be 500 characters or less")
		return
	}
	if s.syncCatalogFn == nil {
		httpx.Error(w, http.StatusNotImplemented, noRegistry)
		return
	}
	// Recorded before the catalogue is fetched, and a failed fetch beside it:
	// the sync changes the platform whether or not a commit follows it.
	var changed bool
	err := s.op.Attempt(r.Context(), sess, operator.Change{
		Action:     "catalog.sync",
		TargetType: "platform",
		TargetID:   "catalog",
		Reason:     body.Reason,
	}, func(ctx context.Context) error {
		var err error
		changed, err = s.syncCatalogFn(ctx)
		return err
	})
	if err != nil {
		failSync(w, err)
		return
	}
	status := "unchanged"
	if changed {
		status = "updated"
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"status": status, "changed": changed})
}

// failSync answers a sync that did not happen.
//
// No registry being configured is how a file-mode deployment runs, so it is a
// refusal the operator reads and not a server failure in the log. Everything
// else — the registry, the signature, the database — is a logged 500.
//
// 422 rather than 409, because the sentence is the answer: the console shows
// the API's own words for a 400 or a 422 and replaces a 409 with its general
// line about a conflict, which told the operator nothing about why.
func failSync(w http.ResponseWriter, err error) {
	if errors.Is(err, appcatalog.ErrNoRegistry) {
		httpx.Error(w, http.StatusUnprocessableEntity, noRegistry)
		return
	}
	operator.Fail(w, err, "could not sync the catalog")
}

// Routes are this screen's, mounted on the console's signed-in group. The
// capability each one asks for is the decision about who may see or do it.
func (s *Service) Routes(r chi.Router) {
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/catalog/status", s.handleCatalogStatusRoute)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/catalog/overview", s.handleCatalogOverviewRoute)
	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).
		Post("/catalog/sync", s.handleCatalogSyncRoute)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/catalog/packages", s.handleListPackages)
	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).
		Post("/catalog/packages/{appID}/approve", s.handleApprovePackage)
	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).
		Post("/catalog/packages/{appID}/retry", s.handleRetryPackage)
	// The local App Store: who may sync the catalogue decides what of it this
	// deployment offers.
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/catalog/global", s.handleGlobalApps)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/catalog/local", s.handleLocalApps)
	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).Post("/catalog/local", s.handleAddLocalApp)
	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).
		Delete("/catalog/local/{id}", operator.Act("id", "could not remove the app", "removed", s.removeLocalApp))
	// Who may use an app: everyone, or the organisations and people listed.
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/catalog/audience/{id}", s.handleAudience)
	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).Put("/catalog/audience/{id}", s.handleSetAudience)
}
