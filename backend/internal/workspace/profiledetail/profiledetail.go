/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Мэдээлэл ба хуваалцалт» (migration 00205): a person's or an organisation's
 * details under one platform-wide code each, filled in once and used
 * everywhere — and shared with a partner only by consent, a bundle at a time,
 * every read logged for the owner (MyInfo, X-Road's once-only, Data Tracker).
 *
 * Who may do what is the definer functions' to decide; the handlers check the
 * shape of a value, nothing more.
 */

package profiledetail

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/mail"
	"regexp"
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

// Path is where a request to share details opens, in either workspace: «Харилцагчид» › «Хүсэлт»
// (frontend features/messages), the share picked by its key.
const Path = "/account/messages?f=requests&r=share:"

// Store is the profile details over the pool dbguard binds.
type Store struct {
	db     *pgxpool.Pool
	notify nexus.Notifier
}

// New builds it.
func New(db *pgxpool.Pool, notify nexus.Notifier) *Store { return &Store{db: db, notify: notify} }

// Field is one code of the catalogue.
type Field struct {
	Code      string   `json:"code"`
	Party     string   `json:"party"`
	Category  string   `json:"category"`
	Kind      string   `json:"kind"`
	Source    string   `json:"source"`
	Sensitive bool     `json:"sensitive"`
	LabelMN   string   `json:"label_mn"`
	LabelEN   string   `json:"label_en"`
	Options   []string `json:"options"`
	// Repeatable holds up to three entries, the first the active one everything reads.
	Repeatable bool `json:"repeatable"`
	// Open is what partners see by being partners (an ID card's, an organisation's public address): never asked for.
	Open bool `json:"open"`
}

// Bundle is a form's worth of codes.
type Bundle struct {
	Code          string   `json:"code"`
	LabelMN       string   `json:"label_mn"`
	LabelEN       string   `json:"label_en"`
	DescriptionMN string   `json:"description_mn"`
	DescriptionEN string   `json:"description_en"`
	Fields        []string `json:"fields"`
}

// Value is one detail as it stands, and where it comes from.
type Value struct {
	Code     string `json:"code"`
	Value    string `json:"value"`
	Verified bool   `json:"verified"`
	Source   string `json:"source"`
}

// Share is a request for details, either way.
type Share struct {
	ID        string   `json:"id"`
	Incoming  bool     `json:"incoming"`
	PartyID   string   `json:"party_id"`
	PartyName string   `json:"party_name"`
	PartyKind string   `json:"party_kind"`
	Bundle    string   `json:"bundle"`
	Fields    []string `json:"fields"`
	// Shared is what the asker may read now: the fields shared so far, all of them once approved.
	Shared    []string `json:"shared"`
	Purpose   string   `json:"purpose"`
	Status    string   `json:"status"`
	ExpiresAt string   `json:"expires_at"`
	CreatedAt string   `json:"created_at"`
	// DecidedAt is when it was answered (approved: all of it shared), for the chat's line at that moment.
	DecidedAt string `json:"decided_at,omitempty"`
	Reads     int64  `json:"reads"`
	// Reciprocal is one shared back to who asked (migration 00215), not asked for.
	Reciprocal bool `json:"reciprocal,omitempty"`
}

// Routes mounts /profile-details inside the authenticated group.
func (s *Store) Routes(r chi.Router) {
	r.Route("/profile-details", func(pr chi.Router) {
		pr.Get("/catalog", s.handleCatalog)
		pr.Get("/mine", s.values(`SELECT code, value, verified, source FROM registry.my_profile()`))
		pr.Put("/mine", s.handleSet)
		pr.Get("/entries", s.handleEntries)
		pr.Post("/fields", s.handleDefine)
		pr.Post("/entries/active", s.handleEntry(`SELECT registry.make_profile_default($1, $2)`))
		pr.Post("/entries/remove", s.handleEntry(`SELECT registry.remove_profile_entry($1, $2)`))
		pr.Get("/me", s.values(`SELECT code, value, verified, source FROM registry.my_person_profile()`))
		pr.Get("/shares", s.handleShares)
		pr.Post("/shares", s.handleRequest)
		pr.Post("/shares/{id}/approve", s.handleRespond(true))
		pr.Post("/shares/{id}/decline", s.handleRespond(false))
		pr.Post("/shares/{id}/share", s.handleShare)
		pr.Post("/shares/{id}/remind", s.handleRemind)
		pr.Delete("/shares/{id}", s.handleEnd)
		pr.Get("/shares/{id}/values", s.handleShared)
		pr.Get("/shares/{id}/log", s.handleLog)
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
		case "23505":
			// uq_profile_shares_one_open (migration 00222): the one sent before still waits on an answer.
			httpx.Error(w, http.StatusConflict, "a request to them is still waiting on an answer")
			return
		case "22023", "23514", "22001", "22P02", "23503":
			httpx.Error(w, http.StatusBadRequest, "bad request")
			return
		}
	}
	slog.ErrorContext(r.Context(), "profile details", "error", err)
	httpx.Error(w, http.StatusInternalServerError, "profile details failed")
}

func stamp(t time.Time) string { return t.UTC().Format(time.RFC3339) }

func (s *Store) handleCatalog(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	ctx := r.Context()
	rows, err := s.db.Query(ctx, `SELECT code, party, category, kind, source, sensitive, label_mn, label_en, options, repeatable, open
		FROM registry.profile_fields ORDER BY party, category, ordinal`)
	if err != nil {
		fail(w, r, err)
		return
	}
	fields := []Field{}
	for rows.Next() {
		var f Field
		if err := rows.Scan(&f.Code, &f.Party, &f.Category, &f.Kind, &f.Source, &f.Sensitive, &f.LabelMN, &f.LabelEN, &f.Options, &f.Repeatable, &f.Open); err != nil {
			rows.Close()
			fail(w, r, err)
			return
		}
		fields = append(fields, f)
	}
	rows.Close()
	brows, err := s.db.Query(ctx, `SELECT code, label_mn, label_en, description_mn, description_en, fields
		FROM registry.profile_bundles ORDER BY ordinal`)
	if err != nil {
		fail(w, r, err)
		return
	}
	defer brows.Close()
	bundles := []Bundle{}
	for brows.Next() {
		var b Bundle
		if err := brows.Scan(&b.Code, &b.LabelMN, &b.LabelEN, &b.DescriptionMN, &b.DescriptionEN, &b.Fields); err != nil {
			fail(w, r, err)
			return
		}
		bundles = append(bundles, b)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"fields": fields, "bundles": bundles})
}

func (s *Store) values(sql string, args ...any) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if _, ok := auth.RequireUser(w, r); !ok {
			return
		}
		out, err := s.read(r.Context(), sql, args...)
		if err != nil {
			fail(w, r, err)
			return
		}
		httpx.JSON(w, http.StatusOK, map[string]any{"values": out})
	}
}

func (s *Store) read(ctx context.Context, sql string, args ...any) ([]Value, error) {
	rows, err := s.db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Value{}
	for rows.Next() {
		var v Value
		if err := rows.Scan(&v.Code, &v.Value, &v.Verified, &v.Source); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

var (
	datePattern   = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)
	phonePattern  = regexp.MustCompile(`^\+?[0-9 ()-]{6,20}$`)
	numberPattern = regexp.MustCompile(`^\d{1,12}$`)
)

// valid says whether value has the shape kind wants. Empty clears a field.
func valid(kind, value string) bool {
	if value == "" {
		return true
	}
	switch kind {
	case "date":
		if !datePattern.MatchString(value) {
			return false
		}
		_, err := time.Parse("2006-01-02", value)
		return err == nil
	case "email":
		a, err := mail.ParseAddress(value)
		return err == nil && a.Address == value
	case "phone":
		return phonePattern.MatchString(value)
	case "number":
		return numberPattern.MatchString(value)
	case "url":
		return strings.HasPrefix(value, "https://") || strings.HasPrefix(value, "http://")
	}
	return true
}

func (s *Store) handleSet(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		Code  string `json:"code"`
		Value string `json:"value"`
		// Entry is which of up to three (1, the active one, when absent).
		Entry int `json:"entry"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<12); err != nil || utf8.RuneCountInString(body.Value) > 1000 {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	body.Value = strings.TrimSpace(body.Value)
	var kind string
	if err := s.db.QueryRow(r.Context(), `SELECT kind FROM registry.profile_fields WHERE code = $1`, body.Code).Scan(&kind); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			httpx.Error(w, http.StatusBadRequest, "no such field")
			return
		}
		fail(w, r, err)
		return
	}
	if !valid(kind, body.Value) {
		httpx.Error(w, http.StatusBadRequest, "invalid "+kind)
		return
	}
	if body.Entry == 0 {
		body.Entry = 1
	}
	if _, err := s.db.Exec(r.Context(), `SELECT registry.set_profile_value($1, $2, $3)`, body.Code, body.Value, body.Entry); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleDefine makes a custom field, or finds the one already named so on this
// side: whoever names it first defines its code for everyone.
func (s *Store) handleDefine(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	var body struct {
		Label   string   `json:"label"`
		Kind    string   `json:"kind"`
		Options []string `json:"options"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<12); err != nil || len(body.Options) > 20 {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	var code string
	var created bool
	if err := s.db.QueryRow(r.Context(), `SELECT code, created FROM registry.define_profile_field($1, $2, $3)`,
		body.Label, body.Kind, body.Options).Scan(&code, &created); err != nil {
		fail(w, r, err)
		return
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	httpx.JSON(w, status, map[string]any{"code": code, "created": created})
}

// handleEntries is every entry this workspace filled in, the alternatives too.
func (s *Store) handleEntries(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	rows, err := s.db.Query(r.Context(), `SELECT code, entry, value FROM registry.my_profile_entries()`)
	if err != nil {
		fail(w, r, err)
		return
	}
	defer rows.Close()
	type entry struct {
		Code  string `json:"code"`
		Entry int    `json:"entry"`
		Value string `json:"value"`
	}
	out := []entry{}
	for rows.Next() {
		var e entry
		if err := rows.Scan(&e.Code, &e.Entry, &e.Value); err != nil {
			fail(w, r, err)
			return
		}
		out = append(out, e)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"entries": out})
}

// handleEntry makes one of a category's entries the active one, or removes it.
func (s *Store) handleEntry(sql string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if _, ok := auth.RequireUser(w, r); !ok {
			return
		}
		var body struct {
			Category string `json:"category"`
			Entry    int    `json:"entry"`
		}
		if err := httpx.DecodeLimited(r, &body, 1<<10); err != nil || body.Category == "" || body.Entry < 1 || body.Entry > 3 {
			httpx.Error(w, http.StatusBadRequest, "name the category and an entry 1–3")
			return
		}
		if _, err := s.db.Exec(r.Context(), sql, body.Category, body.Entry); err != nil {
			fail(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func (s *Store) handleShares(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	rows, err := s.db.Query(r.Context(), `
		SELECT id::text, incoming, party_id::text, party_name, party_kind, bundle, fields, shared, purpose, status, expires_at, created_at, decided_at, reads, reciprocal
		  FROM registry.my_profile_shares()`)
	if err != nil {
		fail(w, r, err)
		return
	}
	defer rows.Close()
	out := []Share{}
	for rows.Next() {
		var sh Share
		var expires, created time.Time
		var decided *time.Time
		if err := rows.Scan(&sh.ID, &sh.Incoming, &sh.PartyID, &sh.PartyName, &sh.PartyKind, &sh.Bundle, &sh.Fields, &sh.Shared, &sh.Purpose,
			&sh.Status, &expires, &created, &decided, &sh.Reads, &sh.Reciprocal); err != nil {
			fail(w, r, err)
			return
		}
		sh.ExpiresAt, sh.CreatedAt = stamp(expires), stamp(created)
		if decided != nil {
			sh.DecidedAt = stamp(*decided)
		}
		out = append(out, sh)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"shares": out})
}

func (s *Store) handleRequest(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		OwnerID string   `json:"owner_id"`
		Bundle  string   `json:"bundle"`
		Fields  []string `json:"fields"`
		Purpose string   `json:"purpose"`
		Days    int      `json:"days"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<14); err != nil || body.OwnerID == "" ||
		utf8.RuneCountInString(strings.TrimSpace(body.Purpose)) < 3 || utf8.RuneCountInString(body.Purpose) > 300 || len(body.Fields) > 100 {
		httpx.Error(w, http.StatusBadRequest, "name the partner, what you need and why")
		return
	}
	ctx := r.Context()
	var id string
	if err := s.db.QueryRow(ctx, `SELECT registry.request_profile_share($1::uuid, $2, $3, $4, $5)::text`,
		body.OwnerID, body.Bundle, body.Fields, body.Purpose, body.Days).Scan(&id); err != nil {
		fail(w, r, err)
		return
	}
	s.ring(ctx, claims, id, "request")
	httpx.JSON(w, http.StatusCreated, map[string]string{"id": id})
}

func (s *Store) handleRespond(accept bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		claims, ok := auth.RequireUser(w, r)
		if !ok {
			return
		}
		id := chi.URLParam(r, "id")
		if _, err := s.db.Exec(r.Context(), `SELECT registry.respond_profile_share($1::uuid, $2)`, id, accept); err != nil {
			fail(w, r, err)
			return
		}
		what := "declined"
		if accept {
			what = "approved"
		}
		s.ring(r.Context(), claims, id, what)
		w.WriteHeader(http.StatusNoContent)
	}
}

// handleShare shares some of what was asked (the chat's card, a field at a press); all of it, the request is
// approved and the asker told.
func (s *Store) handleShare(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Codes []string `json:"codes"`
	}
	if err := httpx.DecodeLimited(r, &body, 1<<14); err != nil || len(body.Codes) == 0 || len(body.Codes) > 100 {
		httpx.Error(w, http.StatusBadRequest, "name what to share")
		return
	}
	id, ctx := chi.URLParam(r, "id"), r.Context()
	if _, err := s.db.Exec(ctx, `SELECT registry.share_profile_fields($1::uuid, $2)`, id, body.Codes); err != nil {
		fail(w, r, err)
		return
	}
	// Read after: the statement that shared sees the row as it was.
	var status string
	_ = s.db.QueryRow(ctx, `SELECT status FROM registry.my_profile_shares() WHERE id = $1::uuid`, id).Scan(&status)
	if status == "approved" {
		s.ring(ctx, claims, id, "approved")
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleRemind asks the owner again, a request of this workspace's still waiting: at most once a day (the
// notification's key is the day's).
func (s *Store) handleRemind(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	id, ctx := chi.URLParam(r, "id"), r.Context()
	var waiting bool
	if err := s.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM registry.my_profile_shares() WHERE id = $1::uuid AND NOT incoming AND status = 'pending')`,
		id).Scan(&waiting); err != nil {
		fail(w, r, err)
		return
	}
	if !waiting {
		httpx.Error(w, http.StatusNotFound, "no such request waiting")
		return
	}
	s.ring(ctx, claims, id, "remind:"+time.Now().UTC().Format("2006-01-02"))
	w.WriteHeader(http.StatusNoContent)
}

func (s *Store) handleEnd(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	if _, err := s.db.Exec(r.Context(), `SELECT registry.end_profile_share($1::uuid)`, chi.URLParam(r, "id")); err != nil {
		fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Store) handleShared(w http.ResponseWriter, r *http.Request) {
	s.values(`SELECT code, value, verified, source FROM registry.shared_profile($1::uuid)`, chi.URLParam(r, "id"))(w, r)
}

func (s *Store) handleLog(w http.ResponseWriter, r *http.Request) {
	if _, ok := auth.RequireUser(w, r); !ok {
		return
	}
	rows, err := s.db.Query(r.Context(), `SELECT reader_name, fields, at FROM registry.profile_share_log($1::uuid)`, chi.URLParam(r, "id"))
	if err != nil {
		fail(w, r, err)
		return
	}
	defer rows.Close()
	type entry struct {
		Reader string `json:"reader"`
		Fields int    `json:"fields"`
		At     string `json:"at"`
	}
	out := []entry{}
	for rows.Next() {
		var e entry
		var at time.Time
		if err := rows.Scan(&e.Reader, &e.Fields, &at); err != nil {
			fail(w, r, err)
			return
		}
		e.At = stamp(at)
		out = append(out, e)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"reads": out})
}

// ring tells the other side: the owner's deciders of a request, the
// requester's of an answer. A bell that fails is logged; the share stands.
func (s *Store) ring(ctx context.Context, claims auth.UserClaims, id, what string) {
	var us string
	_ = s.db.QueryRow(ctx, `SELECT name FROM registry.tenants WHERE id = $1::uuid`, claims.WorkspaceID).Scan(&us)
	rows, err := s.db.Query(ctx, `SELECT user_id::text, workspace_id::text FROM registry.profile_share_recipients($1::uuid)`, id)
	if err != nil {
		slog.WarnContext(ctx, "profile details: could not list whom to ring", "share", id, "error", err)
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
	title := map[string]string{"mn": "Мэдээлэл хүсэлт", "en": "Details requested"}
	body := map[string]string{"mn": us + " таны мэдээллийг хүсэж байна", "en": us + " asks for your details"}
	switch what {
	case "approved":
		title = map[string]string{"mn": "Мэдээлэл хуваалцлаа", "en": "Details shared"}
		body = map[string]string{"mn": us + " мэдээллээ хуваалцлаа", "en": us + " shared their details"}
	case "declined":
		title = map[string]string{"mn": "Мэдээлэл хүсэлт татгалзагдлаа", "en": "Details request declined"}
		body = map[string]string{"mn": us + " татгалзлаа", "en": us + " declined"}
	}
	for _, rc := range to {
		if err := s.notify.Notify(ctx, nexus.Notification{
			UserID: rc.user, App: "io.gerege.nexus.core", Kind: "profile_share",
			Key: "profile:" + id + ":" + what, Title: title, Body: body,
			Link: Path + id + "&w=" + rc.workspace,
		}); err != nil {
			slog.WarnContext(ctx, "profile details: could not ring", "share", id, "user", rc.user, "error", err)
		}
	}
}
