/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// HandleTenants answers which tenants the caller may act for.
//
// A user with one membership gets a list of one. That is not a wasted answer:
// it is what lets the client show where it is without claiming there is
// somewhere else to go.
func (h *Handlers) HandleTenants(w http.ResponseWriter, r *http.Request) {
	claims, ok := RequireUser(w, r)
	if !ok {
		return
	}

	options, err := h.sessions.TenantsForUser(nexus.WithoutWorkspace(r.Context()), claims.UserID)
	if err != nil {
		slog.Error("failed to list the tenants a user belongs to", "user_id", claims.UserID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "failed to list tenants")
		return
	}

	httpx.JSON(w, http.StatusOK, map[string]any{
		"current": claims.WorkspaceID,
		"tenants": options,
		// Which of them this session is reading across. Empty would be
		// ambiguous on the client — "none" and "just the current one" look the
		// same — so the acting organisation is always named.
		"active": activeOrCurrent(claims),
	})
}

func activeOrCurrent(claims UserClaims) []string {
	if len(claims.AllowedWorkspaceIDs) > 0 {
		return claims.AllowedWorkspaceIDs
	}
	return []string{claims.WorkspaceID}
}

// HandleSetActiveTenants chooses which organisations this session reads across.
//
// The list is a request, not an instruction: every id is held against an active
// membership and the ones that do not survive are dropped rather than refused,
// so a tab left open since before somebody changed jobs narrows quietly instead
// of failing. The organisation being acted in is always kept.
func (h *Handlers) HandleSetActiveTenants(w http.ResponseWriter, r *http.Request) {
	var body struct {
		TenantIDs []string `json:"tenant_ids"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<14)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	// A group with this many organisations in it is not what this feature is
	// for, and an unbounded array becomes an unbounded query parameter.
	if len(body.TenantIDs) > 64 {
		httpx.Error(w, http.StatusBadRequest, "too many organisations")
		return
	}

	token := TokenFromRequest(r)
	if token == "" {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	active, err := h.sessions.SetActiveTenants(r.Context(), token, body.TenantIDs)
	if err != nil {
		if errors.Is(err, ErrImpersonated) {
			httpx.Error(w, http.StatusForbidden, ErrImpersonated.Error())
			return
		}
		if errors.Is(err, ErrSessionInvalid) {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		slog.Error("could not set the active organisations", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not save the selection")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"active": active})
}

// HandleSwitchTenant moves the caller's session to another of their tenants.
//
// Until this existed, which tenant a person acted in was decided once, at
// login, by whichever membership was oldest — someone who works for two
// organisations could reach only one of them, and the only way to change that
// was to edit the database. Signing out and back in would not have helped: the
// login picks the same oldest membership every time, deliberately.
func (h *Handlers) HandleSwitchTenant(w http.ResponseWriter, r *http.Request) {
	claims, ok := RequireUser(w, r)
	if !ok {
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxLoginBody)
	var req struct {
		TenantID string `json:"tenant_id"`
	}
	if decodeErr := json.NewDecoder(r.Body).Decode(&req); decodeErr != nil || strings.TrimSpace(req.TenantID) == "" {
		httpx.Error(w, http.StatusBadRequest, "tenant_id is required")
		return
	}
	req.TenantID = strings.TrimSpace(req.TenantID)

	// Already there. Answering rather than rotating keeps a double-click on the
	// tenant you are in from replacing a working session with another one.
	if req.TenantID == claims.WorkspaceID {
		httpx.JSON(w, http.StatusOK, map[string]any{"tenant_id": claims.WorkspaceID, "switched": false})
		return
	}

	token, expiresAt, err := h.sessions.SwitchTenant(nexus.WithoutWorkspace(r.Context()), TokenFromRequest(r), req.TenantID)
	switch {
	case errors.Is(err, ErrImpersonated):
		httpx.Error(w, http.StatusForbidden, ErrImpersonated.Error())
		return
	case errors.Is(err, ErrNotAMember):
		// Not 404: whether that tenant exists is not this caller's business.
		httpx.Error(w, http.StatusForbidden, "no membership in that tenant")
		return
	case errors.Is(err, ErrSessionInvalid):
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	case err != nil:
		slog.Error("failed to switch tenant", "user_id", claims.UserID, "tenant_id", req.TenantID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "failed to switch tenant")
		return
	}

	SetSessionCookie(w, token, expiresAt)
	// Recorded against the tenant being left, because that is the trail an
	// administrator of it reads: this person stopped acting here, and when.
	audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "auth.tenant_switched", "session",
		map[string]any{"from": claims.WorkspaceID, "to": req.TenantID})
	httpx.JSON(w, http.StatusOK, map[string]any{
		"tenant_id":  req.TenantID,
		"switched":   true,
		"expires_at": expiresAt,
	})
}
