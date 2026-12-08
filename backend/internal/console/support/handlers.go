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
	"github.com/gerege-systems/nexus/backend/internal/workspace/identity"
)

// refusals are this screen's own answers, checked before the console's.
var refusals = []operator.Refuse{
	{Err: ErrUserNotFound, Status: http.StatusNotFound},
	{Err: ErrMailNotConfigured, Status: http.StatusBadRequest},
	{Err: ErrPasskeyNotFound, Status: http.StatusNotFound},
	{Err: ErrDeletionNotScheduled, Status: http.StatusConflict},
	{Err: ErrDeletionScheduled, Status: http.StatusConflict},
	{Err: identity.ErrUnknownIdentityKind, Status: http.StatusBadRequest},
	{Err: identity.ErrLastIdentity, Status: http.StatusConflict},
	{Err: identity.ErrNoSuchIdentity, Status: http.StatusNotFound},
}

func (s *Service) handleDeletePasskey(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body operator.Reasoned
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.DeletePasskey(r.Context(), sess, chi.URLParam(r, "id"), chi.URLParam(r, "passkeyID"), body.Reason); err != nil {
		operator.Fail(w, err, "could not remove the passkey", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "removed"})
}

func (s *Service) handleUnlinkIdentity(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		operator.Reasoned
		Kind    string `json:"kind"`
		Issuer  string `json:"issuer"`
		Subject string `json:"subject"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.UnlinkIdentity(r.Context(), sess, chi.URLParam(r, "id"),
		body.Kind, body.Issuer, body.Subject, body.Reason); err != nil {
		operator.Fail(w, err, "could not unlink the identity", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "unlinked"})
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
	ended, grants, err := s.RevokeSessions(r.Context(), sess, chi.URLParam(r, "id"), body.Reason)
	if err != nil {
		operator.Fail(w, err, "could not end the sessions", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"status": "revoked", "sessions": ended, "device_grants": grants})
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
	r.With(s.op.RequireCapability(operator.CapSupport)).
		Post("/people/{id}/2fa/reset", operator.Act("id", "could not reset the second factor", "reset", s.ResetTwoFactor, refusals...))
	r.With(s.op.RequireCapability(operator.CapSupport)).Delete("/people/{id}/passkeys/{passkeyID}", s.handleDeletePasskey)
	r.With(s.op.RequireCapability(operator.CapSupport)).Post("/people/{id}/identities/unlink", s.handleUnlinkIdentity)
	// Switching an account off, and the deletion list, are gated like the
	// organisation's suspension and deletion they mirror.
	r.With(s.op.RequireCapability(operator.CapTenantSuspend)).
		Post("/people/{id}/deactivate", operator.Act("id", "could not deactivate the account", "inactive", s.Deactivate, refusals...))
	r.With(s.op.RequireCapability(operator.CapTenantSuspend)).
		Post("/people/{id}/activate", operator.Act("id", "could not activate the account", "active", s.Activate, refusals...))
	r.With(s.op.RequireCapability(operator.CapTenantDelete)).
		Post("/people/{id}/deletion", operator.Act("id", "could not schedule the deletion", "deletion scheduled", s.ScheduleAccountDeletion, refusals...))
	r.With(s.op.RequireCapability(operator.CapTenantSuspend)).
		Delete("/people/{id}/deletion", operator.Act("id", "could not cancel the deletion", "deletion cancelled", s.CancelAccountDeletion, refusals...))
}
