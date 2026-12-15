/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package pushtokens is a person's push token: the phone a person carries
// registers it for the organisation its session acts in, and pkg/nexus/notify
// reads it back to deliver. It outlived the device line it was filed under.
package pushtokens

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"net/http"
	"os"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/chacha20poly1305"
)

// Handlers serve the registration.
type Handlers struct {
	db *pgxpool.Pool
}

// New builds them. It performs no I/O.
func New(db *pgxpool.Pool) *Handlers { return &Handlers{db: db} }

// Routes is a person's push token, inside the authenticated group.
func (h *Handlers) Routes(r chi.Router) {
	r.With(auth.RefuseImpersonated).Post("/push-tokens", h.HandleRegisterPushToken)
	r.With(auth.RefuseImpersonated).Delete("/push-tokens", h.HandleRemovePushToken)
}

func encryptPushToken(token string) (string, error) {
	keyText := os.Getenv("PUSH_TOKEN_ENCRYPTION_KEY")
	if keyText == "" {
		return "", errors.New("push token encryption key is missing")
	}
	key, err := base64.StdEncoding.DecodeString(keyText)
	if err != nil || len(key) != chacha20poly1305.KeySize {
		return "", errors.New("push token encryption key is invalid")
	}
	aead, _ := chacha20poly1305.NewX(key)
	nonce := make([]byte, aead.NonceSize())
	_, _ = rand.Read(nonce)
	return base64.StdEncoding.EncodeToString(append(nonce, aead.Seal(nil, nonce, []byte(token), nil)...)), nil
}

func (h *Handlers) HandleRegisterPushToken(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	if claims.WorkspaceID == "" {
		// A token is held for the organisation the session acts in
		// (push_tokens.tenant_id is NOT NULL); a session in none has nowhere
		// to put it.
		httpx.Error(w, http.StatusConflict, "push notifications are registered for an organisation; switch to one first")
		return
	}
	var req struct {
		Token    string `json:"token"`
		Provider string `json:"provider"`
		AppID    string `json:"app_id"`
	}
	if httpx.DecodeLimited(r, &req, 16<<10) != nil || len(req.Token) < 16 {
		httpx.Error(w, 400, "invalid push token")
		return
	}
	req.Provider = strings.ToUpper(req.Provider)
	switch req.Provider {
	case "APNS", "FCM":
	case "WNS":
		// A Windows token is the channel URI the sweep will POST to with this
		// deployment's access token: Microsoft's notification hosts only.
		if !validWNSChannel(req.Token) {
			httpx.Error(w, 400, "invalid WNS channel")
			return
		}
	default:
		httpx.Error(w, 400, "invalid push provider")
		return
	}
	encrypted, err := encryptPushToken(req.Token)
	if err != nil {
		httpx.Error(w, 503, "push registration is not configured")
		return
	}
	// Through 00144's function: the token may be held by another organisation
	// whose row RLS hides from this one.
	_, err = h.db.Exec(r.Context(), `SELECT workspace.register_push_token($1, $2, $3, $4, $5, $6)`, claims.WorkspaceID, claims.UserID, req.Provider, secrethash.Hex(strings.TrimSpace(req.Token)), encrypted, req.AppID)
	if err != nil {
		httpx.Error(w, 503, "push registration failed")
		return
	}
	audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "push_token.registered", "push_token",
		map[string]any{"provider": req.Provider, "app_id": req.AppID})
	w.WriteHeader(http.StatusNoContent)
}

// HandleRemovePushToken forgets this person's token on signing out, so that a
// phone handed to somebody else stops showing the last owner's news. Only the
// caller's own token goes: the hash is matched with their user id. Always 204
// — a token that is not theirs, or not there, is nothing to report.
func (h *Handlers) HandleRemovePushToken(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var req struct {
		Token string `json:"token"`
	}
	if httpx.DecodeLimited(r, &req, 16<<10) != nil || len(strings.TrimSpace(req.Token)) < 16 {
		httpx.Error(w, 400, "invalid push token")
		return
	}
	tag, err := h.db.Exec(r.Context(),
		`DELETE FROM workspace.push_tokens WHERE token_hash = $1 AND user_id = $2::uuid`,
		secrethash.Hex(strings.TrimSpace(req.Token)), claims.UserID)
	if err != nil {
		httpx.Error(w, 503, "push removal failed")
		return
	}
	if tag.RowsAffected() > 0 && claims.WorkspaceID != "" {
		audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "push_token.removed", "push_token", nil)
	}
	w.WriteHeader(http.StatusNoContent)
}
