/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"golang.org/x/time/rate"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/live"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// signalMax is the largest signal passed on: an SDP offer with its candidates fits, and the
// notification that carries it stays under Postgres's 8000-byte payload.
const signalMax = 6000

// signalLimit: a connection's setup is an offer, an answer and a few dozen candidates.
// ponytail: per replica, a shared (Redis) limiter if replicas multiply.
var signalLimit = security.NewIPRateLimiter(rate.Limit(2), 60)

// PeerOf is how a party of a conversation is named to the others for P2P (docs/MESSAGES_P2P.md):
// not their account id, which a citizen is not told for an organisation's staff, but a name only
// this conversation knows them by.
func PeerOf(conversation, user string) string {
	if user == "" {
		return ""
	}
	sum := sha256.Sum256([]byte("nexus-peer:" + conversation + ":" + user))
	return hex.EncodeToString(sum[:16])
}

// handleSignal is POST /messages/conversations/{id}/signal {"to": peer, "data": {…}}: one WebRTC
// offer, answer or ICE candidate to another party of the conversation, passed on over the live
// stream (event "signal") and kept nowhere. 404 when the conversation is not the caller's or the
// peer is not in it.
func (s *Store) handleSignal(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	conversation := chi.URLParam(r, "id")
	var body struct {
		To   string          `json:"to"`
		Data json.RawMessage `json:"data"`
	}
	if err := httpx.DecodeLimited(r, &body, signalMax+512); err != nil || uuid.Validate(conversation) != nil ||
		len(body.To) != 32 || len(body.Data) == 0 || len(body.Data) > signalMax || body.Data[0] != '{' {
		httpx.Error(w, http.StatusBadRequest, "bad request")
		return
	}
	if !signalLimit.GetLimiter(claims.UserID).Allow() {
		httpx.Error(w, http.StatusTooManyRequests, "too many signals; wait a moment")
		return
	}
	// conversation_recipients answers only a party, and lists the others: whom this caller may reach.
	rows, err := s.db.Query(r.Context(), `SELECT user_id::text FROM registry.conversation_recipients($1::uuid)`, conversation)
	if err != nil {
		fail(w, r, err)
		return
	}
	var to string
	for rows.Next() {
		var user string
		if rows.Scan(&user) == nil && PeerOf(conversation, user) == body.To {
			to = user
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		fail(w, r, err)
		return
	}
	if to == "" {
		httpx.Error(w, http.StatusNotFound, "no such peer")
		return
	}
	payload, err := json.Marshal(map[string]any{"u": to, "c": conversation, "f": PeerOf(conversation, claims.UserID), "d": body.Data})
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "bad request")
		return
	}
	if err := s.exec(r.Context(), `SELECT pg_notify($1, $2)`, live.SignalChannel, string(payload)); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// typingLimit: the composer says so at most every few seconds.
var typingLimit = security.NewIPRateLimiter(rate.Every(2*time.Second), 2)

// handleTyping is POST /messages/conversations/{id}/typing: «бичиж байна…» to the conversation's other
// parties, over the live stream (event "typing"), kept nowhere. 404 when the conversation is not the caller's.
func (s *Store) handleTyping(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	conversation := chi.URLParam(r, "id")
	if uuid.Validate(conversation) != nil {
		httpx.Error(w, http.StatusBadRequest, "bad request")
		return
	}
	if !typingLimit.GetLimiter(claims.UserID).Allow() {
		w.WriteHeader(http.StatusNoContent) // said a moment ago: nothing new to tell
		return
	}
	var may bool
	if err := s.db.QueryRow(r.Context(), `SELECT registry.may_read_conversation($1::uuid)`, conversation).Scan(&may); err != nil {
		fail(w, r, err)
		return
	}
	if !may {
		httpx.Error(w, http.StatusNotFound, "no such conversation")
		return
	}
	rows, err := s.db.Query(r.Context(), `SELECT user_id::text FROM registry.conversation_recipients($1::uuid)`, conversation)
	if err != nil {
		fail(w, r, err)
		return
	}
	var to []string
	for rows.Next() {
		var user string
		if rows.Scan(&user) == nil {
			to = append(to, user)
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		fail(w, r, err)
		return
	}
	from := PeerOf(conversation, claims.UserID)
	for _, user := range to {
		payload, _ := json.Marshal(map[string]any{"e": "typing", "u": user, "c": conversation, "f": from, "d": map[string]any{}})
		if err := s.exec(r.Context(), `SELECT pg_notify($1, $2)`, live.SignalChannel, string(payload)); err != nil {
			fail(w, r, err)
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}
