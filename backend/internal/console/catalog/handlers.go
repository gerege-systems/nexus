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
	"net/http"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/go-chi/chi/v5"
)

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
		httpx.Error(w, http.StatusNotImplemented, "this deployment reads its app catalog from a file; there is no registry to sync with")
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
		operator.Fail(w, err, "could not sync the catalog")
		return
	}
	status := "unchanged"
	if changed {
		status = "updated"
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"status": status, "changed": changed})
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
