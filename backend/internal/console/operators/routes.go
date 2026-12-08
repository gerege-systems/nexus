/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operators

import (
	"context"
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

func (s *Service) handleCreate(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		NewOperator
		Reason string `json:"reason"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	created, err := s.Create(r.Context(), sess, body.NewOperator, body.Reason)
	if err != nil {
		operator.Fail(w, err, "could not add the operator", createRefusals...)
		return
	}
	httpx.JSON(w, http.StatusCreated, created)
}

func (s *Service) handleConfirm(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		Code   string `json:"code"`
		Reason string `json:"reason"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.Confirm(r.Context(), sess, chi.URLParam(r, "id"), body.Code, body.Reason); err != nil {
		operator.Fail(w, err, "could not confirm the authenticator")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "confirmed"})
}

func (s *Service) handleSetEnabled(enabled bool) http.HandlerFunc {
	return operator.Act("id", "could not change the operator", "saved",
		func(ctx context.Context, sess operator.Session, id, reason string) error {
			return s.SetEnabled(ctx, sess, id, enabled, reason)
		})
}

func (s *Service) handleSetRole(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		Role   string `json:"role"`
		Reason string `json:"reason"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.SetRole(r.Context(), sess, chi.URLParam(r, "id"), operator.Role(body.Role), body.Reason); err != nil {
		operator.Fail(w, err, "could not change the operator's role")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

func (s *Service) handleMyActivity(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	result, err := s.MyActivity(r.Context(), sess)
	if err != nil {
		operator.Fail(w, err, "could not read the profile dashboard")
		return
	}
	httpx.JSON(w, http.StatusOK, result)
}

func (s *Service) handleChangePassword(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		Current string `json:"current"`
		Next    string `json:"next"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.ChangePassword(r.Context(), sess, body.Current, body.Next); err != nil {
		operator.Fail(w, err, "could not change the password")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "changed"})
}

func (s *Service) handleChangeName(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		Name string `json:"name"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.ChangeName(r.Context(), sess, body.Name); err != nil {
		operator.Fail(w, err, "could not change the name")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "changed"})
}

// Routes are this screen's. Every write asks for operator.write — superadmin
// only — and the second factor, because this is the one action that widens who
// may perform every other action. Changing one's own password is the exception
// to both: it is the account's own, and asking for the current one is the
// check that matters.
func (s *Service) Routes(r chi.Router) {
	r.With(s.op.RequireCapability(operator.CapOperatorWrite)).
		Post("/operators", s.handleCreate)
	r.With(s.op.RequireCapability(operator.CapOperatorWrite)).
		Post("/operators/{id}/enrolment", s.handleConfirm)
	r.With(s.op.RequireCapability(operator.CapOperatorWrite)).
		Post("/operators/{id}/disable", s.handleSetEnabled(false))
	r.With(s.op.RequireCapability(operator.CapOperatorWrite)).
		Post("/operators/{id}/enable", s.handleSetEnabled(true))
	r.With(s.op.RequireCapability(operator.CapOperatorWrite)).
		Post("/operators/{id}/role", s.handleSetRole)
	// Rate-limited per address: the current password is the check that
	// matters here, and a borrowed session must not be a way to guess it.
	r.With(s.passwordLimit).Post("/me/password", s.handleChangePassword)
	r.Put("/me/name", s.handleChangeName)
	r.Get("/me/activity", s.handleMyActivity)
	// The caller's own sessions, and ending them. No capability and no second
	// factor: see RevokeMySession for why. Another operator's sessions are not
	// reachable from here at all.
	r.Get("/me/sessions", s.handleMySessions)
	r.Post("/me/sessions/revoke-others", s.handleRevokeOtherSessions)
	r.Post("/me/sessions/{id}/revoke", s.handleRevokeMySession)
}
