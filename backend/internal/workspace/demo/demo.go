/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package demo is «Демо хүсэлт»: the platform's own local app (docs/APPS.md)
// for trying the request model (docs/REQUESTS.md), registered only where
// DEMO_REQUESTS says so. It is installed from the store like any app — a
// citizen in their home, an organisation in its own — and reached only by
// those who installed it.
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

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	manifest "github.com/gerege-systems/nexus/backend/pkg/catalog"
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

// Handlers is the app: a nexus.Module with a person side (nexus.PersonApp).
type Handlers struct {
	db          nexus.DB
	permissions nexus.PermissionStore
}

// New builds it over the platform it is given, as any module is.
func New(p nexus.Platform) *Handlers {
	return &Handlers{db: p.DB(), permissions: p.Permissions()}
}

func (h *Handlers) ID() string                                { return App }
func (h *Handlers) Name() string                              { return "Demo requests" }
func (h *Handlers) Version() string                           { return Version }
func (h *Handlers) Dependencies() []nexus.Dependency          { return nil }
func (h *Handlers) Permissions() []nexus.PermissionDefinition { return nil }

// LocalizedName names it in the caller's language on the rail and in menus.
func (h *Handlers) LocalizedName(locale string) string {
	if locale == "mn" {
		return "Демо хүсэлт"
	}
	return h.Name()
}

// Version is the demo's own; it moves with the platform's.
const Version = "1.0.0"

// Menus: the screen, and every kind of request a service on «Үйлчилгээ».
func (h *Handlers) Menus() []nexus.MenuDefinition {
	// The icon is written out in each entry so the shell's icon map finds it (frontend/scripts/generate-icon-map.mjs).
	service := func(m nexus.MenuDefinition, kind, en, mn, enDesc, mnDesc string, order int) nexus.MenuDefinition {
		m.ID, m.Label, m.Labels, m.Path, m.Order, m.Place = "demo_"+kind, en, map[string]string{"mn": mn},
			"/account/demo?kind="+kind, order, nexus.PlaceServices
		m.Description, m.Descriptions = enDesc, map[string]string{"mn": mnDesc}
		// What a citizen asks of an organisation is a kind of request (MenuDefinition.Request),
		// in the citizen's home; asking a citizen is the organisation's tool, in the organisation.
		// A service shows where it starts.
		m.Request, m.Surface = kind != consentKind, manifest.SurfacePerson
		if kind == consentKind {
			m.Surface = manifest.SurfaceWorkspace
		}
		return m
	}
	return []nexus.MenuDefinition{
		{ID: "demo", Label: "Demo requests", Labels: map[string]string{"mn": "Демо хүсэлт"}, Order: 10},
		{ID: "demo_screen", ParentID: "demo", Label: "Requests", Labels: map[string]string{"mn": "Хүсэлтүүд"},
			Path: "/account/demo", Icon: "flask-conical", Order: 10},
		service(nexus.MenuDefinition{Icon: "file-text"}, "certificate", "Get a certificate", "Тодорхойлолт авах",
			"Ask an organisation for a certificate; it accepts or declines.",
			"Байгууллагаас тодорхойлолт хүснэ. Байгууллага зөвшөөрөх эсвэл татгалзана.", 1),
		service(nexus.MenuDefinition{Icon: "calendar"}, "appointment", "Book an appointment", "Цаг захиалах",
			"Book a time; the organisation takes it up, then marks it done.",
			"Цаг захиална. Байгууллага шийдэж эхлээд, дараа нь гүйцэтгэнэ.", 2),
		service(nexus.MenuDefinition{Icon: "message-square"}, "complaint", "Feedback or complaint", "Санал, гомдол",
			"Send feedback; the organisation answers.", "Санал, гомдол илгээнэ. Байгууллага хариу бичнэ.", 3),
		service(nexus.MenuDefinition{Icon: "shield-check"}, "consent", "Ask a citizen for consent", "Иргэнээс зөвшөөрөл хүсэх",
			"An organisation asks a member for consent; they answer from their Inbox.",
			"Байгууллага гишүүнээсээ зөвшөөрөл хүснэ. Иргэн «Ирсэн»-ээсээ хариулна.", 4),
	}
}

// CatalogApp is its entry in the deployment's own catalogue (catalog.RegisterLocal).
func CatalogApp() manifest.CatalogApp {
	return manifest.CatalogApp{
		ID: App, Slug: "demo", Name: "Demo requests", Version: Version, Visibility: "public", Category: "Demo",
		Description: "Try every kind of request through the real flow: a citizen asks an organisation, an organisation asks a citizen.",
		Translations: map[string]manifest.CatalogAppText{"mn": {Name: "Демо хүсэлт", Category: "Демо",
			Description: "Хүсэлтийн бүх төрлийг бодит урсгалаар нь туршина: иргэн байгууллагаас, байгууллага иргэнээс хүснэ."}},
		Manifest: manifest.Manifest{ID: App, Name: "Demo requests", Version: Version, Platform: ">=1.0.0",
			Surfaces: []string{manifest.SurfaceWorkspace, manifest.SurfacePerson}, ShortName: "Demo",
			ShortNames: map[string]string{"mn": "Демо"}},
	}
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

// RegisterRoutes is the organisation's side, behind the app's gate: its
// requests, deciding them, asking a member.
func (h *Handlers) RegisterRoutes(r chi.Router, gate func(http.Handler) http.Handler) {
	decide := nexus.RequirePermission(h.permissions, decidePermission)
	r.Route("/api/v1/demo/org", func(o chi.Router) {
		o.Use(gate)
		o.Get("/requests", h.handleOrgList)
		o.With(decide).Post("/requests/{id}/decide", h.handleDecide)
		o.With(decide).Get("/people", h.handleOrgPeople)
		o.With(decide).Post("/asks", h.handleAskPerson)
	})
}

// RegisterPersonRoutes is the citizen's side, behind the person gate: their
// own requests, asking an organisation, answering one.
func (h *Handlers) RegisterPersonRoutes(r chi.Router, personGate func(http.Handler) http.Handler) {
	r.Route("/api/v1/demo/me", func(p chi.Router) {
		p.Use(personGate)
		p.Get("/organisations", h.handleOrganisations)
		p.Get("/requests", h.handlePersonList)
		p.Post("/requests", h.handleAsk)
		p.Post("/asks/{id}/answer", h.handleAnswer)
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

// handleOrgList is the organisation's side: its requests, both directions.
// The row policy also admits the caller's own rows as a citizen (`parties`), so
// the organisation is named here as well: a member's requests to other
// organisations are theirs, not this one's.
func (h *Handlers) handleOrgList(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	h.list(w, r, `tenant_id = $2::uuid`, claims.UserID, claims.WorkspaceID)
}

// orgPeople is everyone an organisation ($1) may ask: its members — the
// people its session may read — and the citizens who have asked it something,
// by the name their request carries. Registered people only, never typed in.
const orgPeople = `
	SELECT u.id::text AS id, coalesce(nullif(u.name, ''), u.email)::text AS name, u.email::text AS email
	  FROM workspace.memberships m JOIN registry.users u ON u.id = m.user_id
	 WHERE m.tenant_id = $1::uuid
	UNION
	SELECT d.user_id::text, d.person_name::text, ''
	  FROM workspace.demo_requests d
	 WHERE d.tenant_id = $1::uuid AND d.direction = 'to_org'`

// handleOrgPeople answers GET /demo/org/people: whom the organisation may ask.
func (h *Handlers) handleOrgPeople(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	type person struct {
		ID    string `json:"id"`
		Name  string `json:"name"`
		Email string `json:"email"`
	}
	rows, err := h.db.Query(r.Context(), `SELECT DISTINCT ON (id) id, name, email FROM (`+orgPeople+`) p ORDER BY id, email DESC`, claims.WorkspaceID)
	var out []person
	if err == nil {
		out, err = pgx.CollectRows(rows, pgx.RowToStructByPos[person])
	}
	if err != nil {
		fail(w, err, "could not list the people")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"people": out})
}

// handlePersonList is the citizen's side: their own requests, both directions.
func (h *Handlers) handlePersonList(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	h.list(w, r, `user_id = $1::uuid`, claims.UserID)
}

func (h *Handlers) list(w http.ResponseWriter, r *http.Request, where string, args ...any) {
	rows, err := h.db.Query(r.Context(), `SELECT id::text, direction, kind, body, status, answer, person_name, org_name,
		       user_id = $1::uuid, updated_at
		  FROM workspace.demo_requests WHERE `+where+` ORDER BY updated_at DESC LIMIT 200`, args...)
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
		UserID string `json:"user_id"`
		Body   string `json:"body"`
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
	// Only someone this organisation knows (orgPeople): a member, or a citizen
	// who has asked it something.
	err := h.db.QueryRow(ctx, `
		INSERT INTO workspace.demo_requests (tenant_id, user_id, direction, kind, body, person_name, org_name)
		SELECT t.id, p.id::uuid, 'to_person', $3, $4, p.name, t.name
		  FROM registry.tenants t, (`+orgPeople+`) p
		 WHERE t.id = $1::uuid AND p.id = $2
		 LIMIT 1
		RETURNING id::text, user_id::text, org_name`,
		claims.WorkspaceID, body.UserID, consentKind, strings.TrimSpace(body.Body)).Scan(&id, &userID, &org)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusNotFound, "that person is neither a member of this organisation nor has asked it anything")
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
	item := nexus.PersonItem{
		SourceApp: App, SourceRef: id, ProviderWorkspaceID: orgID, Code: "demo." + kind, Status: status, Answer: answer,
		// Each request opens on its own page here; a certificate is simple enough
		// to be accepted or declined straight from the organisation's list.
		Screen: "/account/demo?id=" + id,
	}
	if kind == "certificate" {
		item.Decide = "/api/v1/demo/org/requests/" + id + "/decide"
	}
	return feed.PublishTo(ctx, userID, item)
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
