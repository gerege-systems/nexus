/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package support

import (
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

// refusals are this screen's own answers, checked before the console's.
var refusals = []operator.Refuse{
	{Err: ErrUserNotFound, Status: http.StatusNotFound},
	{Err: ErrMailNotConfigured, Status: http.StatusBadRequest},
}

func (s *Service) handleFindPeople(w http.ResponseWriter, r *http.Request) {
	people, err := s.FindPeople(r.Context(), r.URL.Query().Get("q"))
	if err != nil {
		operator.Fail(w, err, "could not search for people", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"people": people})
}

func (s *Service) handleRevokeSessions(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body operator.Reasoned
	if !operator.Decode(w, r, &body) {
		return
	}
	ended, err := s.RevokeSessions(r.Context(), sess, chi.URLParam(r, "id"), body.Reason)
	if err != nil {
		operator.Fail(w, err, "could not end the sessions", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"status": "revoked", "sessions": ended})
}

func (s *Service) handleCredentialLink(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		operator.Reasoned
		// TenantID is which organisation the mail is sent on behalf of: the verification service counts
		// its quota per organisation, so the console sends the one the operator was looking at.
		TenantID string `json:"tenant_id"`
		Purpose  string `json:"purpose"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if body.Purpose == "" {
		body.Purpose = "reset"
	}
	if err := s.SendCredentialLink(r.Context(), sess, chi.URLParam(r, "id"), body.TenantID, body.Purpose, body.Reason); err != nil {
		operator.Fail(w, err, "could not send the link", refusals...)
		return
	}
	// The mailed code carries no link; the operator passes this address on.
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "sent", "set_password_url": SetPasswordURL()})
}

// Routes are the help desk's, mounted on the console's signed-in group (restored 2026-11-22: its screen
// had gone with the operator audit's in 1.8x, unintended). Each asks for CapSupport.
func (s *Service) Routes(r chi.Router) {
	r.With(s.op.RequireCapability(operator.CapSupport)).Get("/people", s.handleFindPeople)
	r.With(s.op.RequireCapability(operator.CapSupport)).
		Post("/people/{id}/unlock", operator.Act("id", "could not unlock the account", "unlocked", s.Unlock, refusals...))
	r.With(s.op.RequireCapability(operator.CapSupport)).Post("/people/{id}/sessions/revoke", s.handleRevokeSessions)
	r.With(s.op.RequireCapability(operator.CapSupport)).Post("/people/{id}/credential-link", s.handleCredentialLink)
}
