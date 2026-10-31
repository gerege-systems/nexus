/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package demo is «Демо хүсэлт»: the platform's own test service for the
// request model (docs/REQUESTS.md), on only where DEMO_REQUESTS says so.
//
// It runs every kind of request through the real machinery, so the model can
// be tried end to end without an app:
//
//   - a citizen asks an organisation (direction to_org) — a certificate, an
//     appointment, a complaint. The citizen's copy is a PersonItem naming the
//     organisation as provider, so it is in the citizen's «Илгээсэн» and the
//     organisation's «Ирсэн»; each decision republishes it and rings the citizen.
//   - an organisation asks a citizen (to_person) — consent. It is an "ask."
//     notification, so it is in the citizen's «Ирсэн» and the organisation's
//     «Илгээсэн»; the citizen answers it here.
//
// Rows live in workspace.demo_requests (migration 00177), each side reading
// its own under row-level security.
package demo

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// App is the source every demo request is published under.
const App = "io.gerege.nexus.demo"

// Kinds a citizen may ask of an organisation, and the one an organisation asks
// of a citizen. The screen names them; the code is "demo.<kind>".
var citizenKinds = map[string]bool{"certificate": true, "appointment": true, "complaint": true}

const consentKind = "consent"

// decidePermission is who answers an organisation's requests: the guard its
// join queue has (access.PermissionDecideJoinRequests).
const decidePermission = "join_requests.manage"

// Handlers serves the demo.
type Handlers struct {
	db      *pgxpool.Pool
	authn   *auth.Handlers
	enabled bool
}

// New builds it; enabled is config.DemoRequestsEnabled.
func New(db *pgxpool.Pool, authn *auth.Handlers, enabled bool) *Handlers {
	return &Handlers{db: db, authn: authn, enabled: enabled}
}

// Request is one row as either side reads it.
type Request struct {
	ID         string    `json:"id"`
	Direction  string    `json:"direction"`
	Kind       string    `json:"kind"`
	Body       string    `json:"body"`
	Status     string    `json:"status"`
	Answer     string    `json:"answer"`
	PersonName string    `json:"person_name"`
	OrgName    string    `json:"org_name"`
	Mine       bool      `json:"mine"`
	UpdatedAt  time.Time `json:"updated_at"`
}

// Routes mounts it on the signed-in group. Disabled, it answers only whether it is on.
func (h *Handlers) Routes(r chi.Router) {
	r.Route("/demo", func(d chi.Router) {
		d.Get("/config", func(w http.ResponseWriter, _ *http.Request) {
			httpx.JSON(w, http.StatusOK, map[string]bool{"enabled": h.enabled})
		})
		if !h.enabled {
			return
		}
		decide := h.authn.RequirePermission(decidePermission)
		d.Get("/organisations", h.handleOrganisations)
		d.Get("/requests", h.handleList)
		d.Post("/requests", h.handleAsk)
		d.With(decide).Post("/requests/{id}/decide", h.handleDecide)
		d.With(decide).Post("/asks", h.handleAskPerson)
		d.Post("/asks/{id}/answer", h.handleAnswer)
	})
}

// handleOrganisations lists the organisations a citizen may ask: every
// registered one that is answering, sandboxes aside.
func (h *Handlers) handleOrganisations(w http.ResponseWriter, r *http.Request) {
	rows, err := h.db.Query(r.Context(), `SELECT id::text, name FROM registry.tenants
		WHERE kind = 'organisation' AND NOT sandbox AND suspended_at IS NULL AND deletion_scheduled_at IS NULL
		ORDER BY name LIMIT 200`)
	type org struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	}
	var out []org
	if err == nil {
		out, err = pgx.CollectRows(rows, pgx.RowToStructByPos[org])
	}
	if err != nil {
		fail(w, err, "could not list the organisations")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"organisations": out})
}

// handleList is every demo request this session is a party to: its own as a
// citizen, and its organisation's.
func (h *Handlers) handleList(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	rows, err := h.db.Query(r.Context(), `SELECT id::text, direction, kind, body, status, answer, person_name, org_name,
		       user_id = $1::uuid, updated_at
		  FROM workspace.demo_requests ORDER BY updated_at DESC LIMIT 200`, claims.UserID)
	var out []Request
	if err == nil {
		out, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Request])
	}
	if err != nil {
		fail(w, err, "could not list the demo requests")
		return
	}
	if out == nil {
		out = []Request{}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"requests": out})
}

// handleAsk is a citizen asking an organisation: the row, then their copy.
func (h *Handlers) handleAsk(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Kind  string `json:"kind"`
		OrgID string `json:"org_id"`
		Body  string `json:"body"`
	}
	if !decode(w, r, &body) {
		return
	}
	if !citizenKinds[body.Kind] || body.OrgID == "" || len(body.Body) > 1000 {
		httpx.Error(w, http.StatusBadRequest, "kind must be certificate, appointment or complaint; org_id is required")
		return
	}
	ctx := r.Context()
	var id, org string
	err := h.db.QueryRow(ctx, `
		INSERT INTO workspace.demo_requests (tenant_id, user_id, direction, kind, body, person_name, org_name)
		SELECT t.id, u.id, 'to_org', $3, $4, coalesce(nullif(u.name, ''), u.email), t.name
		  FROM registry.tenants t, registry.users u
		 WHERE t.id = $1::uuid AND t.kind = 'organisation' AND u.id = $2::uuid
		RETURNING id::text, org_name`, body.OrgID, claims.UserID, body.Kind, strings.TrimSpace(body.Body)).Scan(&id, &org)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusNotFound, "no such organisation")
		return
	}
	if err != nil {
		fail(w, err, "could not send the request")
		return
	}
	if err := publish(ctx, claims.UserID, id, body.OrgID, body.Kind, nexus.RequestPending, ""); err != nil {
		slog.WarnContext(ctx, "demo: the citizen's copy was not published", "request", id, "error", err)
	}
	httpx.JSON(w, http.StatusCreated, map[string]string{"id": id, "org_name": org})
}

// handleDecide is the organisation answering a citizen's request: the row, the
// citizen's copy, and their bell.
func (h *Handlers) handleDecide(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Status string `json:"status"`
		Answer string `json:"answer"`
	}
	if !decode(w, r, &body) {
		return
	}
	switch body.Status {
	case nexus.RequestInProgress, nexus.RequestAccepted, nexus.RequestDeclined, nexus.RequestDone:
	default:
		httpx.Error(w, http.StatusBadRequest, "status must be IN_PROGRESS, ACCEPTED, DECLINED or DONE")
		return
	}
	ctx := r.Context()
	var userID, kind, org string
	err := h.db.QueryRow(ctx, `UPDATE workspace.demo_requests SET status = $3, answer = $4, updated_at = now()
		 WHERE id = $1::uuid AND tenant_id = $2::uuid AND direction = 'to_org'
		RETURNING user_id::text, kind, org_name`,
		chi.URLParam(r, "id"), claims.WorkspaceID, body.Status, strings.TrimSpace(body.Answer)).Scan(&userID, &kind, &org)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusNotFound, "no such request in this organisation")
		return
	}
	if err != nil {
		fail(w, err, "could not decide the request")
		return
	}
	if err := publish(ctx, userID, chi.URLParam(r, "id"), claims.WorkspaceID, kind, body.Status, body.Answer); err != nil {
		slog.WarnContext(ctx, "demo: the citizen's copy was not republished", "error", err)
	}
	if err := nexus.Notify(ctx, nexus.Notification{
		UserID: userID, App: App, Key: "decided:" + chi.URLParam(r, "id") + ":" + body.Status, Kind: "demo.decided",
		Title: map[string]string{"mn": org + ": " + stateWord[body.Status], "en": org + ": " + strings.ToLower(body.Status)},
		Body:  map[string]string{"mn": kindWord[kind] + firstLine(body.Answer), "en": kind},
		Link:  "/account/requests/outbox",
	}); err != nil {
		slog.WarnContext(ctx, "demo: the citizen was not told", "error", err)
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": body.Status})
}

// handleAskPerson is the organisation asking one of its members for consent:
// an "ask." notification, which the citizen answers on the demo screen.
func (h *Handlers) handleAskPerson(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Email string `json:"email"`
		Body  string `json:"body"`
	}
	if !decode(w, r, &body) {
		return
	}
	if strings.TrimSpace(body.Body) == "" || len(body.Body) > 1000 {
		httpx.Error(w, http.StatusBadRequest, "say what you ask, in 1000 characters or less")
		return
	}
	ctx := r.Context()
	var id, userID, org string
	// The person is found among this organisation's members: those are the
	// people an organisation's session may read.
	err := h.db.QueryRow(ctx, `
		INSERT INTO workspace.demo_requests (tenant_id, user_id, direction, kind, body, person_name, org_name)
		SELECT t.id, u.id, 'to_person', $3, $4, coalesce(nullif(u.name, ''), u.email), t.name
		  FROM registry.tenants t
		  JOIN workspace.memberships m ON m.tenant_id = t.id
		  JOIN registry.users u ON u.id = m.user_id
		 WHERE t.id = $1::uuid AND lower(u.email) = lower($2)
		RETURNING id::text, user_id::text, org_name`,
		claims.WorkspaceID, strings.TrimSpace(body.Email), consentKind, strings.TrimSpace(body.Body)).Scan(&id, &userID, &org)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusNotFound, "no member of this organisation has that address")
		return
	}
	if err != nil {
		fail(w, err, "could not ask")
		return
	}
	if err := nexus.Notify(ctx, nexus.Notification{
		UserID: userID, App: App, Key: "ask:" + id, Kind: nexus.KindAsk + ".consent",
		Title: map[string]string{"mn": org + " танаас зөвшөөрөл хүсч байна", "en": org + " asks for your consent"},
		Body:  map[string]string{"mn": strings.TrimPrefix(firstLine(body.Body), " · "), "en": strings.TrimPrefix(firstLine(body.Body), " · ")},
		Link:  "/account/demo?ask=" + id,
	}); err != nil {
		slog.WarnContext(ctx, "demo: the citizen was not asked", "error", err)
	}
	httpx.JSON(w, http.StatusCreated, map[string]string{"id": id})
}

// handleAnswer is the citizen answering an organisation's ask.
func (h *Handlers) handleAnswer(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Accept bool   `json:"accept"`
		Answer string `json:"answer"`
	}
	if !decode(w, r, &body) {
		return
	}
	status := nexus.RequestDeclined
	if body.Accept {
		status = nexus.RequestAccepted
	}
	tag, err := h.db.Exec(r.Context(), `UPDATE workspace.demo_requests SET status = $3, answer = $4, updated_at = now()
		 WHERE id = $1::uuid AND user_id = $2::uuid AND direction = 'to_person' AND status = 'PENDING'`,
		chi.URLParam(r, "id"), claims.UserID, status, strings.TrimSpace(body.Answer))
	if err != nil {
		fail(w, err, "could not answer")
		return
	}
	if tag.RowsAffected() == 0 {
		httpx.Error(w, http.StatusNotFound, "no such open ask for you")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": status})
}

// publish writes the citizen's copy of a request to an organisation.
func publish(ctx context.Context, userID, id, orgID, kind, status, answer string) error {
	feed, err := nexus.Capability[nexus.PersonFeed]()
	if err != nil {
		return err
	}
	return feed.PublishTo(ctx, userID, nexus.PersonItem{
		SourceApp: App, SourceRef: id, ProviderWorkspaceID: orgID, Code: "demo." + kind, Status: status, Answer: answer,
	})
}

var stateWord = map[string]string{
	nexus.RequestInProgress: "хүсэлтийг шийдэж байна",
	nexus.RequestAccepted:   "хүсэлтийг зөвшөөрлөө",
	nexus.RequestDeclined:   "хүсэлтийг татгалзлаа",
	nexus.RequestDone:       "хүсэлтийг гүйцэтгэлээ",
}

var kindWord = map[string]string{
	"certificate": "Тодорхойлолт авах",
	"appointment": "Цаг захиалах",
	"complaint":   "Санал, гомдол",
}

func firstLine(s string) string {
	s = strings.TrimSpace(s)
	if s == "" {
		return ""
	}
	if i := strings.IndexByte(s, '\n'); i >= 0 {
		s = s[:i]
	}
	if len([]rune(s)) > 120 {
		s = string([]rune(s)[:120]) + "…"
	}
	return " · " + s
}

func decode(w http.ResponseWriter, r *http.Request, into any) bool {
	if err := httpx.DecodeLimited(r, into, 16<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid body")
		return false
	}
	return true
}

func fail(w http.ResponseWriter, err error, doing string) {
	slog.Error("demo: "+doing, "error", err)
	httpx.Error(w, http.StatusInternalServerError, fmt.Sprintf("%s; the failure has been logged", doing))
}
