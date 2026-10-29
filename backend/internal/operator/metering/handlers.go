/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package metering is what each organisation used, as the console charts it and
// as a spreadsheet.
//
// It stands on internal/operator/operator, which decides who is asking and
// records what they did; nothing in this plane stands on this package.
package metering

import (
	"log/slog"
	"net/http"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/go-chi/chi/v5"
)

func (s *Service) handleUsage(w http.ResponseWriter, r *http.Request) {
	usage, err := s.UsageFor(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		operator.Fail(w, err, "could not read the usage")
		return
	}
	httpx.JSON(w, http.StatusOK, usage)
}

func (s *Service) handleUsageCSV(w http.ResponseWriter, r *http.Request) {
	tenantID := chi.URLParam(r, "id")
	if err := s.WriteUsageCSV(r.Context(), w, tenantID); err != nil {
		if w.Header().Get("Content-Disposition") == "" {
			// Nothing written yet: an unknown organisation is a 404.
			operator.Fail(w, err, "could not read the usage")
			return
		}
		// The file had started, so there is no status left to send: the log
		// is where this goes, and the operator sees a short file.
		slog.Error("control plane: could not write the usage export", "error", err)
	}
}

// handlePlatformUsage answers the platform-wide report: every organisation,
// month to date, in one table.
func (s *Service) handlePlatformUsage(w http.ResponseWriter, r *http.Request) {
	report, err := s.PlatformUsageReport(r.Context())
	if err != nil {
		operator.Fail(w, err, "could not read the platform usage")
		return
	}
	httpx.JSON(w, http.StatusOK, report)
}

// Routes are this screen's, mounted on the console's signed-in group. The
// capability each one asks for is the decision about who may see or do it.
func (s *Service) Routes(r chi.Router) {

	// Every organisation at once, for the month in progress.
	r.With(s.op.RequireCapability(operator.CapTenantRead)).
		Get("/usage", s.handlePlatformUsage)

	// What each organisation used, and the same thing as a spreadsheet.
	r.With(s.op.RequireCapability(operator.CapTenantRead)).
		Get("/tenants/{id}/usage", s.handleUsage)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).
		Get("/tenants/{id}/usage.csv", s.handleUsageCSV)
}
