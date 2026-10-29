/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package access

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
)

// HandleJoinRequests is the queue. Administrator only, like everything else
// under /admin/access: it is a list of people's names and addresses, and the
// decision it leads to is who may act here.
func (h *Handlers) HandleJoinRequests(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	queue, truncated, err := h.PendingJoinRequests(r.Context(), claims.WorkspaceID)
	if err != nil {
		slog.Error("access: could not list join requests", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "failed to list join requests")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"requests": queue, "truncated": truncated})
}

// HandleDecideJoinRequest accepts or declines one.
//
// The verb is in the body rather than in two routes, because it is one decision
// with two answers and an administrator who can give either can give both — two
// routes would suggest a permission boundary that is not there.
func (h *Handlers) HandleDecideJoinRequest(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Accept bool `json:"accept"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}

	switch err := h.Decide(r.Context(), claims.WorkspaceID, chi.URLParam(r, "id"), claims.UserID, body.Accept); {
	case err == nil:
		httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	case errors.Is(err, ErrNoSuchRequest):
		httpx.Error(w, http.StatusNotFound, "no open request with that id")
	case errors.Is(err, auth.ErrQuotaExceeded):
		// The one failure here the administrator can act on, in its own words.
		httpx.Error(w, http.StatusConflict, "this organisation has reached the number of people it may have")
	default:
		httpx.Error(w, http.StatusInternalServerError, "failed to decide the request")
	}
}
