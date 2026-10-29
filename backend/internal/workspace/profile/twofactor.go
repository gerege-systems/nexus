/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package profile

// The caller's own second factor: enrol a TOTP, confirm it with a first code
// (which is when the recovery codes are handed out, once), and switch it off
// again with a code. What it guards is password sign-in — see
// auth/secondfactor.go.
//
// Enrolling needs a recent sign-in, like setting a first password does: a
// stolen session that could enrol its own authenticator would lock the owner
// out of their password sign-in. Switching it off needs a current code, which
// is the factor itself, so a session alone cannot remove it.
//
// The tables are grantless (migration 00137), so every query here runs on the
// platform path and is keyed by the caller's own user id from their session.

import (
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/config"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/totp"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/jackc/pgx/v5"
)

// TwoFactorSignInWindow is how recent the sign-in behind a session must be to
// enrol a second factor.
const TwoFactorSignInWindow = 10 * time.Minute

// HandleTwoFactorStatus answers whether the caller has a second factor.
func (h *Handlers) HandleTwoFactorStatus(w http.ResponseWriter, r *http.Request) {
	claims, err := auth.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	ctx := nexus.WithoutWorkspace(r.Context())
	var enabled bool
	var remaining int
	if err := h.db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM registry.user_totp WHERE user_id = $1::uuid AND confirmed_at IS NOT NULL),
		        (SELECT count(*) FROM registry.user_recovery_codes WHERE user_id = $1::uuid AND used_at IS NULL)`,
		claims.UserID).Scan(&enabled, &remaining); err != nil {
		slog.Error("could not read the caller's second factor", "user_id", claims.UserID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not read the account")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"enabled": enabled, "recovery_codes_remaining": remaining})
}

// HandleTwoFactorSetup starts an enrolment: a new secret, unconfirmed until
// the first code from it arrives. Starting again replaces an unconfirmed one.
func (h *Handlers) HandleTwoFactorSetup(w http.ResponseWriter, r *http.Request) {
	claims, err := auth.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if !h.signedInRecently(w, r, claims.UserID) {
		return
	}
	ctx := nexus.WithoutWorkspace(r.Context())
	account := claims.Email
	if account == "" {
		account = claims.UserID
	}
	secret, uri, err := totp.NewSecret(config.BrandName(), account)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not start the setup")
		return
	}
	sealed, err := totp.Seal(secret)
	if err != nil {
		slog.Error("could not seal a TOTP secret", "user_id", claims.UserID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not start the setup")
		return
	}
	// A confirmed factor is left alone: replacing it is switching it off and
	// enrolling again, and switching off takes a code.
	tag, err := h.db.Exec(ctx,
		`INSERT INTO registry.user_totp (user_id, secret) VALUES ($1::uuid, $2)
		 ON CONFLICT (user_id) DO UPDATE SET secret = EXCLUDED.secret, created_at = NOW(), last_step = 0
		  WHERE registry.user_totp.confirmed_at IS NULL`, claims.UserID, sealed)
	if err != nil {
		slog.Error("could not store a TOTP enrolment", "user_id", claims.UserID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not start the setup")
		return
	}
	if tag.RowsAffected() == 0 {
		httpx.JSON(w, http.StatusConflict, map[string]string{
			"error": "a second factor is already on", "code": "second_factor_enabled",
		})
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"secret": secret, "otpauth_uri": uri})
}

// HandleTwoFactorConfirm turns an enrolment on with its first code and hands
// out the recovery codes — the only time they are ever shown.
func (h *Handlers) HandleTwoFactorConfirm(w http.ResponseWriter, r *http.Request) {
	claims, err := auth.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var body struct {
		Code string `json:"code"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "could not read the request")
		return
	}
	ctx := nexus.WithoutWorkspace(r.Context())
	var stored string
	err = h.db.QueryRow(ctx,
		`SELECT secret FROM registry.user_totp WHERE user_id = $1::uuid AND confirmed_at IS NULL`,
		claims.UserID).Scan(&stored)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.JSON(w, http.StatusConflict, map[string]string{
			"error": "there is no setup to confirm", "code": "second_factor_not_started",
		})
		return
	}
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not read the setup")
		return
	}
	secret, _, err := totp.Open(stored)
	if err != nil {
		slog.Error("could not open a TOTP secret", "user_id", claims.UserID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not read the setup")
		return
	}
	step, ok := totp.Verify(secret, body.Code, time.Now())
	if !ok {
		httpx.JSON(w, http.StatusUnauthorized, map[string]string{
			"error": "that code is not right", "code": auth.SecondFactorInvalid,
		})
		return
	}
	codes, err := auth.NewRecoveryCodes()
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not finish the setup")
		return
	}

	tx, err := h.db.Begin(ctx)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not finish the setup")
		return
	}
	defer func() { _ = tx.Rollback(ctx) }()
	tag, err := tx.Exec(ctx,
		`UPDATE registry.user_totp SET confirmed_at = NOW(), last_step = $2
		  WHERE user_id = $1::uuid AND confirmed_at IS NULL AND secret = $3`, claims.UserID, step, stored)
	if err != nil || tag.RowsAffected() != 1 {
		httpx.JSON(w, http.StatusConflict, map[string]string{
			"error": "the setup changed; start again", "code": "second_factor_not_started",
		})
		return
	}
	if _, err := tx.Exec(ctx, `DELETE FROM registry.user_recovery_codes WHERE user_id = $1::uuid`, claims.UserID); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not finish the setup")
		return
	}
	for _, code := range codes {
		if _, err := tx.Exec(ctx,
			`INSERT INTO registry.user_recovery_codes (user_id, code_hash) VALUES ($1::uuid, $2)`,
			claims.UserID, auth.HashRecoveryCode(code)); err != nil {
			httpx.Error(w, http.StatusInternalServerError, "could not finish the setup")
			return
		}
	}
	if err := tx.Commit(ctx); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not finish the setup")
		return
	}

	// Every other session was opened with the password alone.
	if h.sessions != nil {
		if _, err := h.sessions.RevokeOthersForUser(r.Context(), claims.UserID,
			auth.HashSessionToken(auth.TokenFromRequest(r))); err != nil {
			slog.Error("could not revoke other sessions after enabling a second factor", "user_id", claims.UserID, "error", err)
		}
	}
	audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "profile.second_factor_enabled", "user", nil)
	httpx.JSON(w, http.StatusOK, map[string]any{"enabled": true, "recovery_codes": codes})
}

// HandleTwoFactorDisable switches the second factor off. It takes a current
// TOTP code or a recovery code: the session alone is not enough.
func (h *Handlers) HandleTwoFactorDisable(w http.ResponseWriter, r *http.Request) {
	claims, err := auth.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var body struct {
		Code string `json:"code"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "could not read the request")
		return
	}
	ok, err := auth.VerifySecondFactor(r.Context(), h.db, claims.UserID, body.Code)
	if err != nil {
		slog.Error("could not check a second factor", "user_id", claims.UserID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not read the account")
		return
	}
	if !ok {
		httpx.JSON(w, http.StatusUnauthorized, map[string]string{
			"error": "that code is not right", "code": auth.SecondFactorInvalid,
		})
		return
	}
	ctx := nexus.WithoutWorkspace(r.Context())
	if _, err := h.db.Exec(ctx,
		`WITH t AS (DELETE FROM registry.user_totp WHERE user_id = $1::uuid)
		 DELETE FROM registry.user_recovery_codes WHERE user_id = $1::uuid`, claims.UserID); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "could not switch it off")
		return
	}
	audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "profile.second_factor_disabled", "user", nil)
	httpx.JSON(w, http.StatusOK, map[string]any{"enabled": false})
}

// signedInRecently answers 403 fresh_sign_in_required unless the caller's
// session was opened within TwoFactorSignInWindow.
func (h *Handlers) signedInRecently(w http.ResponseWriter, r *http.Request, userID string) bool {
	if h.sessions == nil {
		httpx.Error(w, http.StatusInternalServerError, "could not check the session")
		return false
	}
	fresh, err := h.sessions.SignedInRecently(r.Context(), auth.TokenFromRequest(r),
		TwoFactorSignInWindow, auth.StrongSignInMethods)
	if err != nil {
		slog.Error("could not check how recently the caller signed in", "user_id", userID, "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not check the session")
		return false
	}
	if !fresh {
		httpx.JSON(w, http.StatusForbidden, map[string]string{
			"error": "setting up a second factor needs a fresh sign-in",
			"code":  FreshSignInRequiredCode,
		})
		return false
	}
	return true
}
