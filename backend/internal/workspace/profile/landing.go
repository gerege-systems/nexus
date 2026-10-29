/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package profile

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
)

// HandleSetLanding names the app a switch into this workspace opens on; empty
// goes back to the dashboard. An organisation's is its administrator's to
// choose, a home's its owner's. /me reads it back as landing_app.
func (h *Handlers) HandleSetLanding(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	if claims.WorkspaceID == "" {
		httpx.Error(w, http.StatusBadRequest, "no workspace")
		return
	}
	var body struct {
		AppID string `json:"app_id"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	appID := strings.TrimSpace(body.AppID)
	if len(appID) > 255 {
		httpx.Error(w, http.StatusBadRequest, "app_id is too long")
		return
	}
	var kind, owner string
	if err := h.db.QueryRow(r.Context(), `SELECT kind, COALESCE(owner_user_id::text, '') FROM registry.tenants WHERE id = $1`,
		claims.WorkspaceID).Scan(&kind, &owner); err != nil {
		httpx.Error(w, http.StatusNotFound, "workspace not found")
		return
	}
	if (kind != "personal" || owner != claims.UserID) && !claims.IsAdmin {
		httpx.Error(w, http.StatusForbidden, "only an administrator chooses where the organisation opens")
		return
	}
	if _, err := h.db.Exec(r.Context(), `UPDATE registry.tenants SET landing_app = NULLIF($1, '') WHERE id = $2`,
		appID, claims.WorkspaceID); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not save")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"landing_app": appID})
}
