/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Partners (migration 00200): a mutual, consented link between two parties —
 * an organisation or a person's home — in either workspace's «Түнш».
 *
 * Nothing here decides who may do what: every read and write is a definer
 * function that checks the session (app.current_user, app.current_tenant)
 * itself, as messages does.
 */

package partners

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// Store is «Түнш» over the pool dbguard binds.
type Store struct {
	db     *pgxpool.Pool
	notify nexus.Notifier
}

// New builds the partner register.
func New(db *pgxpool.Pool, notify nexus.Notifier) *Store {
	return &Store{db: db, notify: notify}
}

// Partner is one live partnership as the caller's workspace sees it.
type Partner struct {
	ID       string `json:"id"`
	Status   string `json:"status"`
	Outgoing bool   `json:"outgoing"`
	PartyID  string `json:"party_id"`
	Name     string `json:"name"`
	// Kind is "organisation" or "personal" (a person).
	Kind        string  `json:"kind"`
	Note        string  `json:"note"`
	Label       string  `json:"label"`
	CreatedAt   string  `json:"created_at"`
	RespondedAt *string `json:"responded_at,omitempty"`
	// Shares is whether this side shows its contact details to the partner;
	// TheyShare whether the partner shows theirs (GET /partners/{id}/contact).
	Shares    bool `json:"shares"`
	TheyShare bool `json:"they_share"`
}

// Contact is the partner's contact card: an organisation's profile, or a
// person's verified phone and real email. Empty fields were never filled in.
type Contact struct {
	Name               string `json:"name"`
	RegistrationNumber string `json:"registration_number,omitempty"`
	Address            string `json:"address,omitempty"`
	Phone              string `json:"phone,omitempty"`
	Email              string `json:"email,omitempty"`
	Website            string `json:"website,omitempty"`
}

// Routes mounts /partners inside the authenticated group.
func (s *Store) Routes(r chi.Router) {
	r.Route("/partners", func(pr chi.Router) {
		pr.Get("/", s.handleList)
		pr.Post("/", s.handleRequest)
		pr.Get("/directory", s.handleDirectory)
		pr.Get("/developer", s.handleDeveloper)
		pr.Get("/policy", s.handlePolicy)
		pr.Put("/policy", s.handleSetPolicy)
		pr.Post("/{id}/accept", s.handleRespond(true))
		pr.Post("/{id}/decline", s.handleRespond(false))
		pr.Put("/{id}/label", s.handleLabel)
		pr.Put("/{id}/share", s.handleShare)
		pr.Get("/{id}/contact", s.handleContact)
		pr.Get("/{id}/open", s.handleOpen)
		pr.Delete("/{id}", s.handleEnd)
	})
}

// List is the workspace's pending and active partnerships.
func (s *Store) List(ctx context.Context) ([]Partner, error) {
	rows, err := s.db.Query(ctx, `
		SELECT id::text, status, outgoing, party_id::text, party_name, party_kind, note, label, created_at, responded_at,
		       shares, they_share
		  FROM registry.my_partnerships()`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Partner{}
	for rows.Next() {
		var p Partner
		var created time.Time
		var responded *time.Time
		if err := rows.Scan(&p.ID, &p.Status, &p.Outgoing, &p.PartyID, &p.Name, &p.Kind, &p.Note, &p.Label, &created, &responded,
			&p.Shares, &p.TheyShare); err != nil {
			return nil, err
		}
		p.CreatedAt = stamp(created)
		if responded != nil {
			at := stamp(*responded)
			p.RespondedAt = &at
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func stamp(t time.Time) string { return t.UTC().Format(time.RFC3339Nano) }

// fail answers an error by the SQLSTATE the definer functions raise.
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
		case "22023":
			if pg.Message == "staff" {
				// A member of an organisation is its staff, not its partner.
				httpx.Error(w, http.StatusConflict, "staff")
				return
			}
			httpx.Error(w, http.StatusBadRequest, "bad request")
			return
		case "23514", "22001", "22P02":
			httpx.Error(w, http.StatusBadRequest, "bad request")
			return
		}
	}
	slog.ErrorContext(r.Context(), "partners", "error", err)
	httpx.Error(w, http.StatusInternalServerError, "partners failed")
}

func (s *Store) handleList(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	list, err := s.List(r.Context())
	if err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"partners": list})
}

// Organisation is one a workspace may ask to be partners with.
type Organisation struct {
	Slug string `json:"slug"`
	Name string `json:"name"`
}

// Directory finds organisations by name, slug or register number: the listed ones (the rule
// request_partnership holds), not the caller's own workspace. Unlike
// /me/directory/organisations it keeps the caller's other organisations: an
// admin of one may partner it with another they also belong to.
func (s *Store) Directory(ctx context.Context, workspaceID, query string) ([]Organisation, error) {
	rows, err := s.db.Query(ctx, `
		SELECT t.slug, t.name FROM registry.tenants t
		 WHERE t.kind = 'organisation' AND t.suspended_at IS NULL AND t.deletion_scheduled_at IS NULL
		   AND (t.join_policy <> 'closed' OR t.root) AND NOT t.sandbox
		   AND t.id IS DISTINCT FROM NULLIF($2, '')::uuid
		   AND (t.name ILIKE '%' || $1 || '%' OR t.slug ILIKE '%' || $1 || '%'
		        OR t.id = registry.partner_by_registration($1))
		 ORDER BY t.name
		 LIMIT 50`, query, workspaceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Organisation{}
	for rows.Next() {
		var o Organisation
		if err := rows.Scan(&o.Slug, &o.Name); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, rows.Err()
}

// handleDeveloper names the developer organisation (the root tenant, 00195):
// the platform's own maker, whom any workspace may ask to be partners
// (00202). 404 when there is none, or when the caller is it.
func (s *Store) handleDeveloper(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var o struct {
		ID   string `json:"id"`
		Slug string `json:"slug"`
		Name string `json:"name"`
	}
	err := s.db.QueryRow(r.Context(), `
		SELECT t.id::text, t.slug, t.name FROM registry.tenants t
		 WHERE t.root AND t.id IS DISTINCT FROM NULLIF($1, '')::uuid`, claims.WorkspaceID).Scan(&o.ID, &o.Slug, &o.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusNotFound, "no developer organisation")
		return
	}
	if err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, o)
}

// handlePolicy answers how this organisation takes partnership requests
// (00203): "manual" (whoever holds partners.manage decides each),
// "organisations" (an organisation's at once, a person's decided) or "auto".
func (s *Store) handlePolicy(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var policy *string
	if err := s.db.QueryRow(r.Context(), `SELECT registry.partner_policy()`).Scan(&policy); err != nil {
		fail(w, r, err)
		return
	}
	if policy == nil {
		httpx.Error(w, http.StatusForbidden, "forbidden")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"policy": *policy})
}

func (s *Store) handleSetPolicy(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		Policy string `json:"policy"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<10); err != nil ||
		(body.Policy != "manual" && body.Policy != "organisations" && body.Policy != "auto") {
		httpx.Error(w, http.StatusBadRequest, "policy is manual, organisations or auto")
		return
	}
	s.done(w, r, `SELECT registry.set_partner_policy($1)`, body.Policy)
}

func (s *Store) handleDirectory(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if q == "" || utf8.RuneCountInString(q) > 100 {
		httpx.JSON(w, http.StatusOK, map[string]any{"organisations": []Organisation{}})
		return
	}
	list, err := s.Directory(r.Context(), claims.WorkspaceID, q)
	if err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"organisations": list})
}

func (s *Store) handleRequest(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Slug   string `json:"slug"`
		Handle string `json:"handle"`
		Note   string `json:"note"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<13); err != nil || utf8.RuneCountInString(body.Note) > 500 ||
		(body.Slug == "") == (body.Handle == "") {
		httpx.Error(w, http.StatusBadRequest, "name either an organisation (slug) or a person (handle)")
		return
	}
	var id, status string
	var created bool
	ctx := r.Context()
	if err := s.db.QueryRow(ctx, `SELECT partnership_id::text, status, created FROM registry.request_partnership($1, $2, $3)`,
		body.Slug, body.Handle, body.Note).Scan(&id, &status, &created); err != nil {
		fail(w, r, err)
		return
	}
	code := http.StatusOK
	switch {
	case created && status == "active":
		// They take this request on their own (partner_policy, 00203): partners already.
		code = http.StatusCreated
		s.ring(ctx, claims, id, "accepted")
	case created:
		code = http.StatusCreated
		s.ring(ctx, claims, id, "request")
	case status == "active":
		// Their request to us was waiting: asking back accepted it.
		s.ring(ctx, claims, id, "accepted")
	}
	httpx.JSON(w, code, map[string]string{"id": id, "status": status})
}

func (s *Store) handleRespond(accept bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		claims, ok := auth.RequireUser(w, r)
		if !ok {
			return
		}
		id := chi.URLParam(r, "id")
		if _, err := s.db.Exec(r.Context(), `SELECT registry.respond_partnership($1::uuid, $2)`, id, accept); err != nil {
			fail(w, r, err)
			return
		}
		if accept {
			s.ring(r.Context(), claims, id, "accepted")
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func (s *Store) handleLabel(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		Label string `json:"label"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<10); err != nil || utf8.RuneCountInString(body.Label) > 60 {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	s.done(w, r, `SELECT registry.label_partnership($1::uuid, $2)`, chi.URLParam(r, "id"), body.Label)
}

func (s *Store) handleShare(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		Share bool `json:"share"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	s.done(w, r, `SELECT registry.share_partnership($1::uuid, $2)`, chi.URLParam(r, "id"), body.Share)
}

// handleContact answers the partner's card, or 404 while the partnership is
// not active or the partner does not share.
func (s *Store) handleContact(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var c Contact
	err := s.db.QueryRow(r.Context(), `
		SELECT legal_name, registration_number, address, phone, email, website FROM registry.partner_contact($1::uuid)`,
		chi.URLParam(r, "id")).Scan(&c.Name, &c.RegistrationNumber, &c.Address, &c.Phone, &c.Email, &c.Website)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, http.StatusNotFound, "not shared")
		return
	}
	if err != nil {
		fail(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, c)
}

// handleOpen answers the partner's open details (registry.partner_open_profile): what an ID card or an
// organisation's public address shows, seen by being partners, never asked for.
func (s *Store) handleOpen(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	rows, err := s.db.Query(r.Context(), `SELECT code, value, verified FROM registry.partner_open_profile($1::uuid)`, chi.URLParam(r, "id"))
	if err != nil {
		fail(w, r, err)
		return
	}
	defer rows.Close()
	type value struct {
		Code     string `json:"code"`
		Value    string `json:"value"`
		Verified bool   `json:"verified"`
	}
	out := []value{}
	for rows.Next() {
		var v value
		if err := rows.Scan(&v.Code, &v.Value, &v.Verified); err != nil {
			fail(w, r, err)
			return
		}
		out = append(out, v)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"values": out})
}

func (s *Store) handleEnd(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	s.done(w, r, `SELECT registry.end_partnership($1::uuid)`, chi.URLParam(r, "id"))
}

func (s *Store) done(w http.ResponseWriter, r *http.Request, sql string, args ...any) {
	if _, err := s.db.Exec(r.Context(), sql, args...); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ring tells the other side's deciders: a new request, or that theirs was
// accepted. A bell that fails is logged; the partnership stands.
func (s *Store) ring(ctx context.Context, claims auth.UserClaims, id, what string) {
	// The bell names us, not them: we are who the recipient hears from.
	var us string
	_ = s.db.QueryRow(ctx, `SELECT name FROM registry.tenants WHERE id = $1::uuid`, claims.WorkspaceID).Scan(&us)
	rows, err := s.db.Query(ctx, `SELECT user_id::text, workspace_id::text FROM registry.partnership_recipients($1::uuid)`, id)
	if err != nil {
		slog.WarnContext(ctx, "partners: could not list whom to ring", "partnership", id, "error", err)
		return
	}
	type recipient struct{ user, workspace string }
	var to []recipient
	for rows.Next() {
		var rc recipient
		if err := rows.Scan(&rc.user, &rc.workspace); err != nil {
			rows.Close()
			return
		}
		to = append(to, rc)
	}
	rows.Close()

	title := map[string]string{"mn": "Холбогдох хүсэлт", "en": "Connection request"}
	body := map[string]string{"mn": us + " танд холбогдох хүсэлт илгээлээ", "en": us + " asked to connect with you"}
	if what == "accepted" {
		title = map[string]string{"mn": "Харилцагч боллоо", "en": "Connection accepted"}
		body = map[string]string{"mn": us + " таны харилцагч боллоо", "en": us + " is now your connection"}
	}
	// «Харилцагчид» (frontend features/messages): a request under its «Хүсэлт», a new partner under its «Харилцагчид».
	link := "/account/messages?f=requests&w="
	if what == "accepted" {
		link = "/account/messages?f=partners&w="
	}
	for _, rc := range to {
		n := nexus.Notification{
			UserID: rc.user, App: "io.gerege.nexus.core", Kind: "partner",
			Key:   "partner:" + id + ":" + what,
			Title: title, Body: body,
			Link: link + rc.workspace,
		}
		if err := s.notify.Notify(ctx, n); err != nil {
			slog.WarnContext(ctx, "partners: could not ring", "partnership", id, "user", rc.user, "error", err)
		}
	}
}
