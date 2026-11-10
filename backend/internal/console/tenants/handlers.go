/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package tenants is an organisation as the deployment sees it: created,
// suspended, resumed, exported, deleted after a grace period, and held to a quota.
//
// It stands on internal/console/operator, which decides who is asking and
// records what they did; nothing in this plane stands on this package.
package tenants

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
)

// SetTenantMaintenance opens or closes one organisation for writing.
func (s *Service) SetTenantMaintenance(ctx context.Context, sess operator.Session, tenantID string, on bool, message, reason string) error {
	before, err := s.op.StateOf(ctx, tenantID)
	if err != nil {
		return err
	}
	defer s.changed(tenantID)
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.maintenance",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     reason,
		Before:     before,
		After:      map[string]any{"maintenance": on, "message": message},
	}, func(ctx context.Context, tx pgx.Tx) error {
		if !on {
			_, err := tx.Exec(ctx,
				`UPDATE registry.tenants SET maintenance_at = NULL, maintenance_message = '' WHERE id = $1::uuid`,
				tenantID)
			return err
		}
		_, err := tx.Exec(ctx,
			`UPDATE registry.tenants SET maintenance_at = NOW(), maintenance_message = $2 WHERE id = $1::uuid`,
			tenantID, message)
		return err
	})
}

func (s *Service) handleListTenants(w http.ResponseWriter, r *http.Request) {
	tenants, err := s.ListTenants(r.Context(), r.URL.Query().Get("q"))
	if err != nil {
		slog.Error("control plane: could not list the organisations", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not read the organisations")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"tenants": tenants})
}

func (s *Service) handleGetTenant(w http.ResponseWriter, r *http.Request) {
	detail, err := s.GetTenant(r.Context(), chi.URLParam(r, "id"))
	if errors.Is(err, operator.ErrTenantNotFound) {
		httpx.Error(w, http.StatusNotFound, "no such organisation")
		return
	}
	if err != nil {
		// An id that is not a UUID reaches here as a database error rather than
		// as operator.ErrTenantNotFound, and answering 500 for a typed-in URL would put
		// a red line in the error tracker for somebody's slip.
		if operator.IsInvalidUUID(err) {
			httpx.Error(w, http.StatusNotFound, "no such organisation")
			return
		}
		slog.Error("control plane: could not read the organisation", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not read the organisation")
		return
	}
	httpx.JSON(w, http.StatusOK, detail)
}

func (s *Service) handleCreateTenant(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var params NewTenant
	if !operator.Decode(w, r, &params) {
		return
	}
	created, err := s.CreateTenant(r.Context(), sess, params)
	if err != nil {
		operator.Fail(w, err, "could not create the organisation", refusals...)
		return
	}
	httpx.JSON(w, http.StatusCreated, created)
}

func (s *Service) handleExportTenant(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	bundle, err := s.ExportTenant(r.Context(), sess, chi.URLParam(r, "id"))
	if err != nil {
		operator.Fail(w, err, "could not export the organisation", refusals...)
		return
	}
	w.Header().Set("Content-Disposition",
		`attachment; filename="`+bundle.Tenant.Slug+`-export.json"`)
	httpx.JSON(w, http.StatusOK, bundle)
}

func (s *Service) handleSetQuota(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		Quota
		Reason string `json:"reason"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.SetQuota(r.Context(), sess, chi.URLParam(r, "id"), body.Quota, body.Reason); err != nil {
		operator.Fail(w, err, "could not set the limits", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

func (s *Service) handleListDeletions(w http.ResponseWriter, r *http.Request) {
	pending, err := s.TenantsAwaitingDeletion(r.Context())
	if err != nil {
		operator.Fail(w, err, "could not list the organisations awaiting deletion", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"tenants": pending})
}

func (s *Service) handleImpersonate(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		operator.Reasoned
		UserID string `json:"user_id"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	link, err := s.op.BeginImpersonation(r.Context(), sess, chi.URLParam(r, "id"), body.UserID, body.Reason)
	if err != nil {
		operator.Fail(w, err, "could not start the session", refusals...)
		return
	}
	// The link is returned rather than redirected to: the console is on
	// another hostname, and the operator's browser has to make the journey
	// itself for the cookie to land where it belongs.
	httpx.JSON(w, http.StatusOK, map[string]any{
		"url":     link,
		"minutes": int(operator.ImpersonationWindow.Minutes()),
	})
}

func (s *Service) handleTenantMaintenance(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		operator.Reasoned
		On      bool   `json:"on"`
		Message string `json:"message"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.SetTenantMaintenance(r.Context(), sess, chi.URLParam(r, "id"),
		body.On, body.Message, body.Reason); err != nil {
		operator.Fail(w, err, "could not change the maintenance state", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

// Routes are this screen's, mounted on the console's signed-in group. The
// capability each one asks for is the decision about who may see or do it.
func (s *Service) Routes(r chi.Router) {

	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/tenants", s.handleListTenants)

	// Where a new organisation's details come from, and who may be its first
	// administrator. Both are reads behind the capability that opens one:
	// looking up a registration number is what creating an organisation begins
	// with, and the list of verified people is a list of names and addresses.
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).
		Get("/directory/organisation", s.handleFindOrganisation)
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).
		Get("/directory/people", s.handleVerifiedPeople)
	// One person by registration number, straight from the register. It sits
	// with its two siblings rather than with the operator screen that uses it:
	// this plane has one directory client, and the screens that need a name
	// spelled the way the register spells it ask the same route for it.
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).
		Get("/directory/person", s.handleFindPerson)
	// Staffing an organisation after it is open. The second factor for the
	// same reason as opening one: it hands somebody the keys to an
	// organisation's data, and a borrowed console session should not be
	// enough for that.
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).
		Post("/tenants/{id}/people", s.handleAddMember)
	// The developer organisation's first admin, from the e-ID read on the
	// console right after its first sign-in (root_admin.go).
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/root-admin", s.handleRootAdminNeeded)
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).Post("/root-admin", s.handleRootAdmin)
	// Changing what somebody already inside may do: the same keys, the same
	// second factor.
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).
		Put("/tenants/{id}/people/{userID}/roles", s.handleSetMemberRoles)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/tenants/{id}", s.handleGetTenant)

	// The organisation's life. Deletion is a date thirty days out, not the
	// deed, so one operator schedules it and one button cancels it.
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).
		Post("/tenants", s.handleCreateTenant)
	// The same act, many times. Same capability for the same reason: it is not
	// a different privilege, it is the one the console already has, exercised
	// on a list. See bulk.go for why it is not one transaction.
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).
		Post("/tenants/bulk", s.handleCreateTenants)
	r.With(s.op.RequireCapability(operator.CapTenantSuspend)).
		Post("/tenants/{id}/suspend", operator.Act("id", "could not suspend the organisation", "suspended", s.Suspend, refusals...))
	r.With(s.op.RequireCapability(operator.CapTenantSuspend)).
		Post("/tenants/{id}/resume", operator.Act("id", "could not resume the organisation", "active", s.Resume, refusals...))
	r.With(s.op.RequireCapability(operator.CapTenantDelete)).
		Post("/tenants/{id}/deletion", operator.Act("id", "could not delete the organisation", "deletion scheduled", s.ScheduleDeletion, refusals...))
	r.With(s.op.RequireCapability(operator.CapTenantSuspend)).
		Delete("/tenants/{id}/deletion", operator.Act("id", "could not cancel the deletion", "deletion cancelled", s.CancelDeletion, refusals...))
	// The export reads the organisation's actual data, so it is gated like
	// the deletion it usually precedes rather than like a read: the same
	// capability, and a second factor. See export.go for why this one
	// action is allowed to leave the console's usual boundary.
	r.With(s.op.RequireCapability(operator.CapTenantDelete)).
		Get("/tenants/{id}/export", s.handleExportTenant)
	r.With(s.op.RequireCapability(operator.CapQuotaWrite)).
		Put("/tenants/{id}/quota", s.handleSetQuota)
	// Which apps an organisation may have (apps.go). Reading it is reading
	// the organisation; deciding it is part of opening one, so it takes the
	// same capability and second factor as opening one does.
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/tenants/apps", s.handleListCatalogApps)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/tenants/{id}/apps", s.handleGetAppAccess)
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).
		Put("/tenants/{id}/apps", s.handleSetAppAccess)

	// What is counting down. On its own route rather than inside the
	// organisation list, because it is the one screen an operator should
	// look at without being asked to.
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/deletions", s.handleListDeletions)

	r.With(s.op.RequireCapability(operator.CapImpersonate)).
		Post("/tenants/{id}/impersonate", s.handleImpersonate)

	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).
		Post("/tenants/{id}/maintenance", s.handleTenantMaintenance)
}
