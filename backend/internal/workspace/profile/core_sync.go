/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package profile

import (
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/geregecore"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// Refreshing an organisation's own details from the register that holds them.
//
// The fields on this screen are the organisation's legal identity: they print
// on documents and a signature names the organisation by them. They
// were also, until now, typed in — once, by whoever installed the software, and
// never again. An organisation that changes its address changes it at the
// register and nowhere else, so the copy here goes stale silently, and the day
// it matters is the day somebody is looking at a document that disagrees with
// the state's record of them.
//
// This asks the register instead. It is deliberately a button rather than a
// nightly job: what comes back overwrites what an administrator can see on the
// screen in front of them, and doing that unattended would mean an edit
// somebody made on Tuesday quietly disappearing on Wednesday.

// core is the directory client, built per request so a token an operator sets
// in the console is the token the next refresh presents.
func core() *geregecore.Client {
	return geregecore.FromEnv()
}

// HandleSyncTenantProfileFromCore is mounted behind requireAdmin, like the
// update it performs.
func (h *Handlers) HandleSyncTenantProfileFromCore(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}

	var registration string
	if err := h.db.QueryRow(r.Context(),
		`SELECT COALESCE(registration_number, '') FROM workspace.tenant_profiles WHERE tenant_id = $1`,
		tenantID).Scan(&registration); err != nil {
		slog.Error("tenant: could not read the registration number", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not load the organisation")
		return
	}
	if strings.TrimSpace(registration) == "" {
		httpx.Error(w, http.StatusBadRequest,
			"this organisation has no registration number, so there is nothing to look up")
		return
	}

	found, err := core().FindOrganisation(r.Context(), registration)
	switch {
	case errors.Is(err, geregecore.ErrNotConfigured):
		httpx.Error(w, http.StatusServiceUnavailable, "the Gerege Core register is not configured on this deployment")
		return
	case errors.Is(err, geregecore.ErrNotFound):
		httpx.Error(w, http.StatusNotFound,
			"the Gerege Core register has no organisation with that number")
		return
	case err != nil:
		// The directory's own words (and a transport error's) are logged, not
		// relayed: they are somebody else's text arriving unedited.
		slog.Error("tenant: the Gerege Core register lookup failed", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusBadGateway, "the Gerege Core register could not be reached")
		return
	}

	// The register is a third party, and what it calls a logo ends up in an
	// <img src> on every screen this organisation has. Only a web address is
	// kept; anything else leaves the current logo alone.
	logo := found.LogoImageURL
	if !nexusWebURL(logo) {
		logo = ""
	}

	// COALESCE on the register's side rather than the column's: a field the
	// directory does not hold leaves what is here alone. A refresh that blanked
	// a phone number because the register has none would be worse than one that
	// never ran.
	if _, err := h.db.Exec(r.Context(),
		`UPDATE workspace.tenant_profiles
		    SET legal_name   = COALESCE(NULLIF($2, ''), legal_name),
		        phone        = COALESCE(NULLIF($3, ''), phone),
		        email        = COALESCE(NULLIF($4, ''), email),
		        address_line = COALESCE(NULLIF($5, ''), address_line),
		        logo_url     = COALESCE(NULLIF($6, ''), logo_url)
		  WHERE tenant_id = $1`,
		tenantID, found.Name, found.PhoneNo, found.Email, found.AddressDetail, logo,
	); err != nil {
		slog.Error("tenant: could not write the refreshed profile", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not save the organisation")
		return
	}

	actor, _ := auth.UserFromContext(r.Context())
	audit.Record(r.Context(), tenantID, actor.UserID, "tenant.profile_synced_from_core", "tenant_profile",
		map[string]any{"registration_number": found.RegNo, "core_id": found.ID})
	slog.Info("tenant: the organisation was refreshed from the Gerege Core register",
		"tenant_id", tenantID, "registration_number", found.RegNo, "core_id", found.ID)
	h.HandleGetTenantProfile(w, r)
}
