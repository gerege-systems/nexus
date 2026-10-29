/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package emailverify

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/security"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// Email verification.
//
// The mail is sent by the hosted service and carries a code; this platform
// asks for it and checks the code the person types back. Both endpoints are
// for a signed-in screen (app modules call the Go API directly): /verify/send
// asks for a code, /verify/check confirms one.

// emailVerifyError maps a service error onto a status.
//
// The distinction that matters to an integrator is retryable versus not: a rate
// limit and an upstream failure will work later, a malformed address will not,
// and a missing key is nobody's fault but the operator's.
func emailVerifyError(w http.ResponseWriter, err error) {
	var invalid *InvalidError
	var limited *RateLimitedError
	switch {
	case errors.As(err, &invalid):
		httpx.Error(w, http.StatusBadRequest, invalid.Error())
	case errors.As(err, &limited):
		w.Header().Set("Retry-After", strconv.Itoa(int(limited.RetryAfter.Round(time.Second).Seconds())))
		httpx.Error(w, http.StatusTooManyRequests, limited.Error())
	case errors.Is(err, ErrNotConfigured), errors.Is(err, ErrUnauthorizedKey):
		// This deployment's configuration, not the request's. 503 says "not
		// right now, and not because of what you sent".
		httpx.Error(w, http.StatusServiceUnavailable, err.Error())
	case errors.Is(err, ErrUpstream):
		httpx.Error(w, http.StatusBadGateway, err.Error())
	case errors.Is(err, ErrWrongCode):
		httpx.Error(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, ErrCodeSpent):
		httpx.Error(w, http.StatusGone, err.Error())
	default:
		slog.Error("emailverify: request failed", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "the verification request could not be completed")
	}
}

// HandleVerifySend asks the hosted service to mail a code.
//
// It is inside the authenticated group: the caller is one of this platform's
// own screens. A system outside Gerege Nexus does not come through here at all
// — it holds its own key with the verification service and calls it directly.
func (s *Service) HandleVerifySend(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	var req struct {
		Email   string `json:"email"`
		Purpose string `json:"purpose"`
	}
	if httpx.DecodeLimited(r, &req, 8<<10) != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid verification request")
		return
	}
	claims, _ := auth.UserFromContext(r.Context())
	verification, err := s.Send(r.Context(), tenantID, Request{
		Email: req.Email, Purpose: req.Purpose, Source: "portal", ClientIP: security.ClientIP(r),
	})
	if err != nil {
		emailVerifyError(w, err)
		return
	}
	audit.Record(r.Context(), tenantID, claims.UserID, "send", "email_verification",
		map[string]any{"id": verification.ID, "purpose": verification.Purpose})
	httpx.JSON(w, http.StatusOK, verification)
}

// HandleVerifyCheck confirms a verification with the code the person typed.
func (s *Service) HandleVerifyCheck(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	var req struct {
		ID   string `json:"id"`
		Code string `json:"code"`
	}
	if httpx.DecodeLimited(r, &req, 4<<10) != nil || req.ID == "" {
		httpx.Error(w, http.StatusBadRequest, "invalid verification check")
		return
	}
	// Another organisation's verification is refused before an attempt is
	// spent on it, and says no more than a spent code.
	if owner, err := s.TenantOf(r.Context(), req.ID); err != nil || owner != tenantID {
		if err == nil {
			err = ErrCodeSpent
		}
		emailVerifyError(w, err)
		return
	}
	verification, err := s.Check(r.Context(), req.ID, req.Code)
	if err != nil {
		emailVerifyError(w, err)
		return
	}
	claims, _ := auth.UserFromContext(r.Context())
	audit.Record(r.Context(), tenantID, claims.UserID, "confirmed", "email_verification",
		map[string]any{"id": verification.ID, "source": verification.Source, "purpose": verification.Purpose})
	httpx.JSON(w, http.StatusOK, verification)
}
