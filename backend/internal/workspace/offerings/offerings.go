/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Who an organisation's services are for (migration 00204): its own staff
 * (the default), its partners, or everyone. Others use what is opened to them
 * by sending a request, which lands in the organisation's «Ирсэн хүсэлт» and
 * the requester's «Илгээсэн» (docs/REQUESTS.md).
 *
 * The audience is the database's to check, listing and requesting alike
 * (registry.may_use_service); hiding a card is not a boundary.
 */

package offerings

import (
	"errors"
	"log/slog"
	"net/http"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// Store is the services' audience over the pool dbguard binds.
type Store struct {
	db     *pgxpool.Pool
	notify nexus.Notifier
}

// New builds it.
func New(db *pgxpool.Pool, notify nexus.Notifier) *Store {
	return &Store{db: db, notify: notify}
}

// Offered is another organisation's service open to the caller's workspace.
type Offered struct {
	TenantID    string `json:"tenant_id"`
	TenantName  string `json:"tenant_name"`
	AppID       string `json:"app_id"`
	MenuID      string `json:"menu_id"`
	Audience    string `json:"audience"`
	Title       string `json:"title"`
	Description string `json:"description"`
}

// Setting is one of this organisation's services opened beyond its staff.
type Setting struct {
	AppID       string `json:"app_id"`
	MenuID      string `json:"menu_id"`
	Audience    string `json:"audience"`
	Title       string `json:"title"`
	Description string `json:"description"`
}

// Routes mounts /offerings inside the authenticated group; setting an
// audience is the organisation's administrator's.
func (s *Store) Routes(r chi.Router, requireAdmin func(http.Handler) http.Handler) {
	r.Route("/offerings", func(or chi.Router) {
		or.Get("/", s.handleOffered)
		or.With(requireAdmin).Get("/mine", s.handleMine)
		or.With(requireAdmin).Put("/mine", s.handleSet)
		or.Post("/requests", s.handleRequest)
		or.Post("/requests/{id}/decide", s.handleDecide)
	})
}

func fail(w http.ResponseWriter, r *http.Request, err error) {
	var pg *pgconn.PgError
	if errors.As(err, &pg) {
		switch pg.Code {
		case "P0002":
			httpx.Error(w, http.StatusNotFound, "not found")
			return
		case "42501":
			httpx.Error(w, http.StatusForbidden, "forbidden")
			return
		case "54000":
			httpx.Error(w, http.StatusTooManyRequests, "too many requests; wait an hour")
			return
		case "22023", "23514", "22001", "22P02":
			httpx.Error(w, http.StatusBadRequest, "bad request")
			return
		}
	}
	slog.ErrorContext(r.Context(), "offerings", "error", err)
	httpx.Error(w, http.StatusInternalServerError, "offerings failed")
}

func (s *Store) handleOffered(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	rows, err := s.db.Query(r.Context(),
		`SELECT tenant_id::text, tenant_name, app_id, menu_id, audience, title, description FROM registry.offered_services()`)
	if err != nil {
		fail(w, r, err)
		return
	}
	defer rows.Close()
	out := []Offered{}
	for rows.Next() {
		var o Offered
		if err := rows.Scan(&o.TenantID, &o.TenantName, &o.AppID, &o.MenuID, &o.Audience, &o.Title, &o.Description); err != nil {
			fail(w, r, err)
			return
		}
		out = append(out, o)
	}
	if err := rows.Err(); err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"services": out})
}

func (s *Store) handleMine(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	rows, err := s.db.Query(r.Context(), `
		SELECT app_id, menu_id, audience, title, description FROM registry.service_audience
		 WHERE tenant_id = $1::uuid ORDER BY title`, claims.WorkspaceID)
	if err != nil {
		fail(w, r, err)
		return
	}
	defer rows.Close()
	out := []Setting{}
	for rows.Next() {
		var st Setting
		if err := rows.Scan(&st.AppID, &st.MenuID, &st.Audience, &st.Title, &st.Description); err != nil {
			fail(w, r, err)
			return
		}
		out = append(out, st)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"services": out})
}

// handleSet opens one service to partners or everyone, or back to the staff
// alone ("staff" removes the row). The title and description travel with it:
// the outsiders who read it never read the app's manifest.
func (s *Store) handleSet(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body Setting
	if err := httpx.DecodeLimited(r, &body, 1<<13); err != nil || body.AppID == "" || body.MenuID == "" ||
		(body.Audience != "staff" && body.Audience != "partners" && body.Audience != "public") ||
		utf8.RuneCountInString(body.Title) > 200 || utf8.RuneCountInString(body.Description) > 1000 {
		httpx.Error(w, http.StatusBadRequest, "name the service and its audience: staff, partners or public")
		return
	}
	ctx := r.Context()
	var err error
	if body.Audience == "staff" {
		_, err = s.db.Exec(ctx, `DELETE FROM registry.service_audience WHERE tenant_id = $1::uuid AND app_id = $2 AND menu_id = $3`,
			claims.WorkspaceID, body.AppID, body.MenuID)
	} else {
		_, err = s.db.Exec(ctx, `
			INSERT INTO registry.service_audience (tenant_id, app_id, menu_id, audience, title, description, updated_by)
			VALUES ($1::uuid, $2, $3, $4, $5, $6, $7::uuid)
			ON CONFLICT (tenant_id, app_id, menu_id) DO UPDATE
			   SET audience = EXCLUDED.audience, title = EXCLUDED.title, description = EXCLUDED.description,
			       updated_by = EXCLUDED.updated_by, updated_at = now()`,
			claims.WorkspaceID, body.AppID, body.MenuID, body.Audience, body.Title, body.Description, claims.UserID)
	}
	if err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Store) handleRequest(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		TenantID string `json:"tenant_id"`
		AppID    string `json:"app_id"`
		MenuID   string `json:"menu_id"`
		Note     string `json:"note"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<13); err != nil || body.TenantID == "" || utf8.RuneCountInString(body.Note) > 1000 {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	var id string
	if err := s.db.QueryRow(r.Context(), `SELECT registry.request_service($1::uuid, $2, $3, $4)::text`,
		body.TenantID, body.AppID, body.MenuID, body.Note).Scan(&id); err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]string{"id": id})
}

// handleDecide is the request's simple decision (nexus.PersonItem.Decide):
// the «Ирсэн хүсэлт» row's approve and decline. The requester is told.
func (s *Store) handleDecide(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		Status string `json:"status"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<12); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	ctx := r.Context()
	id := chi.URLParam(r, "id")
	var requester string
	if err := s.db.QueryRow(ctx, `SELECT registry.decide_service_request($1::uuid, $2)::text`, id, body.Status).Scan(&requester); err != nil {
		fail(w, r, err)
		return
	}
	title := map[string]string{"mn": "Үйлчилгээний хүсэлт зөвшөөрөгдлөө", "en": "Service request accepted"}
	if body.Status == "DECLINED" {
		title = map[string]string{"mn": "Үйлчилгээний хүсэлт татгалзагдлаа", "en": "Service request declined"}
	}
	if err := s.notify.Notify(ctx, nexus.Notification{
		UserID: requester, App: "io.gerege.nexus.core", Kind: "service_request",
		Key: "service:" + id + ":" + body.Status, Title: title, Body: title,
		Link: "/account/messages?f=requests",
	}); err != nil {
		slog.WarnContext(ctx, "offerings: could not tell the requester", "request", id, "error", err)
	}
	w.WriteHeader(http.StatusNoContent)
}
