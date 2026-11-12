/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The rest of a person's «Work» (/work): skills, schedules, pages, message
 * channels and API keys (migration 00182). Each is the person's own, read and
 * written by user_id, like their tasks (work.go).
 */

package person

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
)

var errWorkInvalid = errors.New("invalid")

func workFailure(w http.ResponseWriter, r *http.Request, err error, what string) {
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		httpx.Error(w, http.StatusNotFound, "not found")
	case errors.Is(err, errWorkInvalid):
		httpx.Error(w, http.StatusBadRequest, err.Error())
	default:
		httpx.ServerError(w, r, err, "failed to "+what)
	}
}

func invalid(format string, args ...any) error {
	return fmt.Errorf("%w: "+format, append([]any{errWorkInvalid}, args...)...)
}

func pathID(w http.ResponseWriter, r *http.Request) (string, bool) {
	id := chi.URLParam(r, "id")
	if uuid.Validate(id) != nil {
		httpx.Error(w, http.StatusNotFound, "not found")
		return "", false
	}
	return id, true
}

func randomToken(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// ---------------------------------------------------------------------------
// Pages: an answer the person keeps as a page of its own, private or read by
// anybody who has its link (GET /api/v1/pages/{token}, HandleSharedPage).

// Page is one kept page.
type Page struct {
	ID         string    `json:"id"`
	TaskID     *string   `json:"task_id"`
	Title      string    `json:"title"`
	Body       string    `json:"body,omitempty"`
	Visibility string    `json:"visibility"`
	ShareToken string    `json:"share_token"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
	// Kind is "table" when the body holds a markdown table, else "doc": the
	// list's (bodiless) way to say what a page is (Үр дүн's filters).
	Kind string `json:"kind,omitempty"`
}

// bodyKind is the SQL that reads Kind from a body: a markdown table's
// separator row (|---|---|) makes it a table.
const bodyKind = `CASE WHEN body ~ '\|\s*:?-{3,}:?\s*\|' THEN 'table' ELSE 'doc' END`

const pageColumns = `id::text, task_id::text, title, body, visibility, share_token, created_at, updated_at`

func scanPage(row pgx.Row) (Page, error) {
	var p Page
	err := row.Scan(&p.ID, &p.TaskID, &p.Title, &p.Body, &p.Visibility, &p.ShareToken, &p.CreatedAt, &p.UpdatedAt)
	return p, err
}

// HandlePages lists (GET, without bodies) or keeps one (POST {title, body, task_id}).
func (s *Store) HandlePages(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	if r.Method == http.MethodPost {
		var req struct {
			Title  string  `json:"title"`
			Body   string  `json:"body"`
			TaskID *string `json:"task_id"`
		}
		if httpx.DecodeLimited(r, &req, 1<<20) != nil {
			httpx.Error(w, http.StatusBadRequest, "invalid page")
			return
		}
		req.Title = taskTitle(req.Title)
		if req.Title == "" || strings.TrimSpace(req.Body) == "" || utf8.RuneCountInString(req.Body) > 200000 {
			workFailure(w, r, invalid("a page needs a title and some content, at most 200 000 characters"), "keep the page")
			return
		}
		if req.TaskID != nil && uuid.Validate(*req.TaskID) != nil {
			req.TaskID = nil
		}
		p, err := scanPage(s.db.QueryRow(r.Context(),
			`INSERT INTO registry.person_pages (user_id, task_id, title, body, share_token)
			 VALUES ($1, (SELECT id FROM registry.person_tasks WHERE user_id = $1 AND id = $2::uuid), $3, $4, $5)
			 RETURNING `+pageColumns, userID, req.TaskID, req.Title, req.Body, randomToken(24)))
		if err != nil {
			workFailure(w, r, err, "keep the page")
			return
		}
		httpx.JSON(w, http.StatusCreated, p)
		return
	}
	rows, err := s.db.Query(r.Context(),
		`SELECT id::text, task_id::text, title, '', visibility, share_token, created_at, updated_at, `+bodyKind+`
		   FROM registry.person_pages WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 200`, userID)
	if err != nil {
		workFailure(w, r, err, "read the pages")
		return
	}
	// CollectRows reports a stream that failed partway; a bare rows.Next() loop
	// reads that as a clean end and shows a short list as the whole one.
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Page, error) {
		var p Page
		err := row.Scan(&p.ID, &p.TaskID, &p.Title, &p.Body, &p.Visibility, &p.ShareToken, &p.CreatedAt, &p.UpdatedAt, &p.Kind)
		return p, err
	})
	if err != nil {
		workFailure(w, r, err, "read the pages")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"items": list})
}

// HandlePage reads (GET), changes (PATCH {title, body, visibility}) or deletes one.
func (s *Store) HandlePage(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	switch r.Method {
	case http.MethodDelete:
		if _, err := s.db.Exec(r.Context(), `DELETE FROM registry.person_pages WHERE user_id = $1 AND id = $2`, userID, id); err != nil {
			workFailure(w, r, err, "delete the page")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	case http.MethodPatch:
		var req struct {
			Title      *string `json:"title"`
			Body       *string `json:"body"`
			Visibility *string `json:"visibility"`
		}
		if httpx.DecodeLimited(r, &req, 1<<20) != nil {
			httpx.Error(w, http.StatusBadRequest, "invalid page")
			return
		}
		if req.Visibility != nil && *req.Visibility != "private" && *req.Visibility != "link" {
			workFailure(w, r, invalid("visibility is private or link"), "keep the page")
			return
		}
		if req.Title != nil {
			t := taskTitle(*req.Title)
			req.Title = &t
		}
		p, err := scanPage(s.db.QueryRow(r.Context(),
			`UPDATE registry.person_pages SET title = coalesce(nullif($3, ''), title), body = coalesce($4, body),
			        visibility = coalesce($5, visibility), updated_at = now()
			  WHERE user_id = $1 AND id = $2 RETURNING `+pageColumns, userID, id, req.Title, req.Body, req.Visibility))
		if err != nil {
			workFailure(w, r, err, "keep the page")
			return
		}
		httpx.JSON(w, http.StatusOK, p)
	default:
		p, err := scanPage(s.db.QueryRow(r.Context(),
			`SELECT `+pageColumns+` FROM registry.person_pages WHERE user_id = $1 AND id = $2`, userID, id))
		if err != nil {
			workFailure(w, r, err, "read the page")
			return
		}
		httpx.JSON(w, http.StatusOK, p)
	}
}

// HandleSharedPage is a page read by its link: anybody, no session, only a
// page its person has set to «link».
func (s *Store) HandleSharedPage(w http.ResponseWriter, r *http.Request) {
	token := chi.URLParam(r, "token")
	if len(token) < 16 || len(token) > 64 {
		httpx.Error(w, http.StatusNotFound, "not found")
		return
	}
	var title, body string
	var updated time.Time
	err := s.db.QueryRow(r.Context(),
		`SELECT title, body, updated_at FROM registry.person_pages WHERE share_token = $1 AND visibility = 'link'`, token).
		Scan(&title, &body, &updated)
	if err != nil {
		workFailure(w, r, err, "read the page")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"title": title, "body": body, "updated_at": updated})
}

// ---------------------------------------------------------------------------
// API keys: for a person's own scripts. Only the hash is kept; the key is
// shown once, when it is made.

// APIKey is one key, without its secret.
type APIKey struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Scope      string     `json:"scope"`
	Prefix     string     `json:"prefix"`
	CreatedAt  time.Time  `json:"created_at"`
	LastUsedAt *time.Time `json:"last_used_at"`
	Key        string     `json:"key,omitempty"`
}

// HandleAPIKeys lists (GET) or makes one (POST {name, scope}); the answer to
// POST carries the key, once.
func (s *Store) HandleAPIKeys(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	if r.Method == http.MethodPost {
		var req struct{ Name, Scope string }
		if httpx.DecodeLimited(r, &req, 4<<10) != nil {
			httpx.Error(w, http.StatusBadRequest, "invalid key")
			return
		}
		req.Name = strings.TrimSpace(req.Name)
		if req.Name == "" || utf8.RuneCountInString(req.Name) > 100 || (req.Scope != "read" && req.Scope != "tasks") {
			workFailure(w, r, invalid("a key needs a name and a scope (read or tasks)"), "make the key")
			return
		}
		key := "nx_" + randomToken(32)
		k := APIKey{Name: req.Name, Scope: req.Scope, Prefix: key[:10], Key: key}
		if err := s.db.QueryRow(r.Context(),
			`INSERT INTO registry.person_api_keys (user_id, name, scope, prefix, key_hash) VALUES ($1, $2, $3, $4, $5)
			 RETURNING id::text, created_at`, userID, k.Name, k.Scope, k.Prefix, secrethash.Hex(key)).Scan(&k.ID, &k.CreatedAt); err != nil {
			workFailure(w, r, err, "make the key")
			return
		}
		httpx.JSON(w, http.StatusCreated, k)
		return
	}
	rows, err := s.db.Query(r.Context(),
		`SELECT id::text, name, scope, prefix, created_at, last_used_at FROM registry.person_api_keys
		  WHERE user_id = $1 ORDER BY created_at DESC`, userID)
	if err != nil {
		workFailure(w, r, err, "read the keys")
		return
	}
	// As in HandlePages: a stream that failed partway is not a short list.
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (APIKey, error) {
		var k APIKey
		err := row.Scan(&k.ID, &k.Name, &k.Scope, &k.Prefix, &k.CreatedAt, &k.LastUsedAt)
		return k, err
	})
	if err != nil {
		workFailure(w, r, err, "read the keys")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"items": list})
}

// HandleAPIKey revokes one (DELETE).
func (s *Store) HandleAPIKey(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if _, err := s.db.Exec(r.Context(), `DELETE FROM registry.person_api_keys WHERE user_id = $1 AND id = $2`, userID, id); err != nil {
		workFailure(w, r, err, "revoke the key")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// pairCode is what a person sends a bot to say the chat is theirs.
func pairCode() string {
	const digits = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	b := make([]byte, 8)
	for i := range b {
		n, _ := rand.Int(rand.Reader, big.NewInt(int64(len(digits))))
		b[i] = digits[n.Int64()]
	}
	return string(b)
}
