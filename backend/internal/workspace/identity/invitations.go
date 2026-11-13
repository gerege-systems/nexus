/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package identity

import (
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/accounts"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// An organisation's invitation to somebody who already has an account here is
// an offer, theirs to accept or decline (accounts/invitations.go). Only the
// invitations filed under the caller's own e-ID register number are listed or
// answered; the register number itself never comes back.

// HandlePendingInvitations: GET /profile/invitations →
// {"invitations":[{"id","organisation","role","expires_at"}]}.
func (h *Handlers) HandlePendingInvitations(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	invitations, err := h.accounts.PendingInvitations(r.Context(), claims.UserID)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to load the invitations")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"invitations": invitations})
}

// HandleAnswerInvitation: POST /profile/invitations/{id} {"accept": true|false}
// → {"status":"accepted"|"declined"}. 404 for an invitation that is not the
// caller's to answer; 409 when the organisation cannot take them in now.
func (h *Handlers) HandleAnswerInvitation(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var req struct {
		Accept *bool `json:"accept"`
	}
	if httpx.DecodeLimited(r, &req, 1<<10) != nil || req.Accept == nil {
		httpx.Error(w, http.StatusBadRequest, `"accept" is required`)
		return
	}
	err := h.accounts.AnswerInvitation(r.Context(), claims.UserID, chi.URLParam(r, "id"), *req.Accept)
	switch {
	case errors.Is(err, accounts.ErrNoSuchInvitation):
		httpx.Error(w, http.StatusNotFound, "no such invitation")
		return
	case errors.Is(err, accounts.ErrInvitationNotAccepted):
		httpx.Error(w, http.StatusConflict, "the organisation cannot take you in now")
		return
	case err != nil:
		httpx.ServerError(w, r, err, "failed to answer the invitation")
		return
	}
	status := "declined"
	if *req.Accept {
		status = "accepted"
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": status})
}
