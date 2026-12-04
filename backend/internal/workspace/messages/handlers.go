/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// PermissionReply is answering citizens as the organisation (00197).
const PermissionReply = "messages.reply"

// Routes mounts /messages inside the authenticated group. Clients hear about new
// messages over the live stream (GET /api/v1/me/live, docs/MESSAGES.md), not by polling.
func (s *Store) Routes(r chi.Router) {
	r.Route("/messages", func(mr chi.Router) {
		mr.Get("/conversations", s.handleList)
		mr.Post("/conversations", s.handleOpen)
		mr.Get("/conversations/{id}/messages", s.handleMessages)
		mr.Post("/conversations/{id}/messages", s.handlePost)
		mr.Post("/conversations/{id}/read", s.handleRead)
		mr.Post("/conversations/{id}/signal", s.handleSignal)
		mr.Post("/conversations/{id}/typing", s.handleTyping)
		mr.Post("/conversations/{id}/attachments/{aid}/relay", s.handleRelayPut)
		mr.Get("/conversations/{id}/attachments/{aid}/relay", s.handleRelayGet)
		mr.Post("/conversations/{id}/attachments/{aid}/held", s.handleHeld)
		mr.Get("/conversations/{id}/attachments/{aid}/holders", s.handleHolders)
		mr.Post("/conversations/{id}/members", s.handleAddMembers)
		mr.Delete("/conversations/{id}/members/me", s.handleLeave)
		mr.Delete("/conversations/{id}", s.handleClear)
		reply := s.authn.RequirePermission(PermissionReply)
		mr.With(reply).Post("/conversations/{id}/block", s.handleBlock(true))
		mr.With(reply).Delete("/conversations/{id}/block", s.handleBlock(false))
		mr.Get("/unread", s.handleUnread)
		mr.Get("/colleagues", s.handleColleagues)
		mr.Get("/ice", s.handleICE)
		mr.Post("/ice/report", s.handleICEReport)
	})
}

// fail answers an error from the store. The definer functions say what went
// wrong by SQLSTATE: not a party (P0002) is 404, refused (42501) is 403,
// the rate limit (54000) is 429, a reused attachment id (23505) is 409, and a bad value is 400.
func fail(w http.ResponseWriter, r *http.Request, err error) {
	var pg *pgconn.PgError
	switch {
	case errors.Is(err, errNotFound):
		httpx.Error(w, http.StatusNotFound, "no such conversation")
	case errors.Is(err, errBadRequest):
		httpx.Error(w, http.StatusBadRequest, "bad request")
	case errors.As(err, &pg):
		switch pg.Code {
		case "P0002":
			httpx.Error(w, http.StatusNotFound, "no such conversation")
		case "42501":
			httpx.Error(w, http.StatusForbidden, "forbidden")
		case "54000":
			httpx.Error(w, http.StatusTooManyRequests, "too many messages; wait a minute")
		case "23505":
			httpx.Error(w, http.StatusConflict, "attachment id already used in this conversation")
		case "23514", "22001", "22023", "22P02":
			httpx.Error(w, http.StatusBadRequest, "bad request")
		default:
			slog.ErrorContext(r.Context(), "messages", "error", err)
			httpx.Error(w, http.StatusInternalServerError, "messages failed")
		}
	default:
		slog.ErrorContext(r.Context(), "messages", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "messages failed")
	}
}

func (s *Store) handleList(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	list, err := s.Conversations(r.Context(), claims, "")
	if err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"conversations": list})
}

func (s *Store) handleOpen(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Kind      string   `json:"kind"`
		Slug      string   `json:"slug"`
		MemberIDs []string `json:"member_ids"`
		Title     string   `json:"title"`
		// PartnershipID opens the conversation with a partner (kind "partner").
		PartnershipID string `json:"partnership_id"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<14); err != nil || utf8.RuneCountInString(body.Title) > 120 {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	id, created, err := s.Open(r.Context(), body.Kind, strings.TrimSpace(body.Slug), body.MemberIDs, body.Title, body.PartnershipID)
	if err != nil {
		fail(w, r, err)
		return
	}
	// Opened on purpose: a conversation this reader deleted is back on their list (empty of what was deleted).
	if err := s.exec(r.Context(), `SELECT registry.show_conversation($1::uuid)`, id); err != nil {
		fail(w, r, err)
		return
	}
	list, err := s.Conversations(r.Context(), claims, id)
	if err != nil || len(list) == 0 {
		fail(w, r, errors.Join(errors.New("read the opened conversation"), err))
		return
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	httpx.JSON(w, status, list[0])
}

func (s *Store) handleMessages(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	q := r.URL.Query()
	limit, _ := strconv.Atoi(q.Get("limit"))
	page, next, err := s.Messages(r.Context(), claims, chi.URLParam(r, "id"), q.Get("after"), q.Get("before"), limit)
	if err != nil {
		fail(w, r, err)
		return
	}
	out := map[string]any{"messages": page}
	// When the other side last read it (conversation_seen_at): the thread marks «Уншсан» up to there.
	var seen *time.Time
	if err := s.db.QueryRow(r.Context(), `SELECT registry.conversation_seen_at($1::uuid)`, chi.URLParam(r, "id")).Scan(&seen); err != nil {
		fail(w, r, err)
		return
	}
	if seen != nil {
		out["seen_at"] = stamp(*seen)
	}
	if next != "" {
		out["next"] = next
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (s *Store) handlePost(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Body        string       `json:"body"`
		Attachments []Attachment `json:"attachments"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<17); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	m, err := s.Post(r.Context(), claims, chi.URLParam(r, "id"), body.Body, body.Attachments)
	if err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusCreated, m)
}

func (s *Store) handleRead(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	s.done(w, r, s.exec(r.Context(), `SELECT registry.mark_conversation_read($1::uuid)`, chi.URLParam(r, "id")))
}

func (s *Store) handleAddMembers(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		UserIDs []string `json:"user_ids"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<14); err != nil || len(body.UserIDs) == 0 {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	s.done(w, r, s.exec(r.Context(), `SELECT registry.add_conversation_members($1::uuid, $2::uuid[])`,
		chi.URLParam(r, "id"), body.UserIDs))
}

func (s *Store) handleLeave(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	s.done(w, r, s.exec(r.Context(), `SELECT registry.leave_conversation($1::uuid)`, chi.URLParam(r, "id")))
}

// handleClear is «Чат устгах»: for the caller only (clear_conversation, migration 00223).
func (s *Store) handleClear(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	s.done(w, r, s.exec(r.Context(), `SELECT registry.clear_conversation($1::uuid)`, chi.URLParam(r, "id")))
}

func (s *Store) handleBlock(blocked bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if _, ok := auth.RequireUser(w, r); !ok {
			return
		}
		s.done(w, r, s.exec(r.Context(), `SELECT registry.block_conversation($1::uuid, $2)`, chi.URLParam(r, "id"), blocked))
	}
}

func (s *Store) handleUnread(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	n, err := s.Unread(r.Context(), claims)
	if err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]int{"count": n})
}

func (s *Store) handleColleagues(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	list, err := s.Colleagues(r.Context(), claims)
	if err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"colleagues": list})
}

// done answers a write that returns nothing.
func (s *Store) done(w http.ResponseWriter, r *http.Request, err error) {
	if err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
