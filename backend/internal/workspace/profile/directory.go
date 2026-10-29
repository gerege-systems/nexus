/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * What this organisation says it does, in public.
 *
 * Beside the legal profile because it is the same kind of thing: a statement
 * the organisation makes about itself, read by people who are not in it. The
 * difference is who it is for — the profile answers "who are you" for a consent
 * screen and a registry, and this answers "what do you do" for somebody looking
 * for a service.
 *
 * Publishing is a separate act from accepting the work. An organisation that
 * handles a kind of request has decided something about its own queue;
 * appearing in a deployment-wide directory is a promise to strangers. Migration
 * 00090 keeps those two apart by making this table the publication itself.
 */

package profile

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
)

// ErrLocalCodeIsPrivate is somebody trying to publish a code from their own
// namespace. 00062 set that namespace aside for codes an organisation invents
// for itself; a deployment-wide directory is the one place they must not
// appear, because two organisations' local.x are not the same service and the
// list has no way to say so.
var ErrLocalCodeIsPrivate = errors.New("a local. code is this organisation's own and cannot be published")

// Service is one published offer, as its owner sees it.
type Service struct {
	ID    string `json:"id"`
	Code  string `json:"code"`
	Title string `json:"title"`
}

// PublishedServices is this organisation's own list.
//
// No tenant_id in the WHERE clause and no filter on suspension: an
// administrator looking at their own list should see what they published,
// including while the organisation is suspended and the public list is hiding
// it. What limits this to one organisation is the row-level policy.
func (h *Handlers) PublishedServices(ctx context.Context) ([]Service, error) {
	rows, err := h.db.Query(ctx, `
		SELECT id::text, code, title FROM registry.service_directory
		 WHERE tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid
		 ORDER BY code`)
	if err != nil {
		return nil, fmt.Errorf("list the published services: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Service, error) {
		var one Service
		if err := row.Scan(&one.ID, &one.Code, &one.Title); err != nil {
			return one, fmt.Errorf("read a published service: %w", err)
		}
		return one, nil
	})
}

// PublishService adds one, or renames one already there.
//
// The `local.` rule is not checked here on purpose. It is a CHECK constraint in
// 00090, and 00062 wrote down why that is the right place: a Go function that
// validates every code is forgotten one day, and a constraint is not. What this
// does is turn the database's refusal into words, because "violates check
// constraint" is not something to put in front of an administrator.
func (h *Handlers) PublishService(ctx context.Context, tenantID, actorUserID, code, title string) error {
	code = strings.TrimSpace(code)
	if strings.HasPrefix(strings.ToLower(code), "local.") {
		return ErrLocalCodeIsPrivate
	}
	if _, err := h.db.Exec(ctx,
		`INSERT INTO registry.service_directory (tenant_id, code, title, published_by)
		 VALUES ($1::uuid, $2, $3, $4::uuid)
		 ON CONFLICT (tenant_id, code) DO UPDATE SET title = EXCLUDED.title`,
		tenantID, code, strings.TrimSpace(title), actorUserID); err != nil {
		return fmt.Errorf("publish %q: %w", code, err)
	}
	return nil
}

// ErrNoSuchService is an id this organisation has not published: somebody
// else's, already withdrawn, or not an id at all. One error for the three, so
// an administrator trying ids learns nothing about another organisation's list
// that the public directory does not already say.
var ErrNoSuchService = errors.New("no published service with that id")

// WithdrawService takes one back out of the directory.
//
// A delete rather than a flag: the row is the publication, so withdrawing it is
// removing the row. Nothing is lost that the organisation did not put there
// itself, and its own queue — whether it still accepts this kind of request —
// is a different thing that this never touched.
//
// tenantID is in the WHERE clause because the directory is readable by every
// organisation on purpose, and until 00123 its one policy covered DELETE with
// the same USING (true): any administrator could withdraw any organisation's
// service by id. The migration narrows the write half; this clause is the
// primary control it backs up.
func (h *Handlers) WithdrawService(ctx context.Context, tenantID, id string) error {
	if _, err := uuid.Parse(id); err != nil {
		return ErrNoSuchService
	}
	tag, err := h.db.Exec(ctx,
		`DELETE FROM registry.service_directory WHERE id = $1::uuid AND tenant_id = $2::uuid`, id, tenantID)
	if err != nil {
		return fmt.Errorf("withdraw a published service: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNoSuchService
	}
	return nil
}

// HandlePublishedServices, HandlePublishService and HandleWithdrawService are
// the administrator's three. Kept together at the end of the file they belong
// to rather than in the shared handler file, because they are one screen.
func (h *Handlers) HandlePublishedServices(w http.ResponseWriter, r *http.Request) {
	list, err := h.PublishedServices(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "failed to list published services")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"services": list})
}

func (h *Handlers) HandlePublishService(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	var body struct {
		Code  string `json:"code"`
		Title string `json:"title"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	var pgErr *pgconn.PgError
	switch err := h.PublishService(r.Context(), claims.WorkspaceID, claims.UserID, body.Code, body.Title); {
	case err == nil:
		audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "service.published", "service_directory",
			map[string]any{"code": strings.TrimSpace(body.Code), "title": strings.TrimSpace(body.Title)})
		httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	case errors.Is(err, ErrLocalCodeIsPrivate):
		httpx.Error(w, http.StatusConflict, err.Error())
	case errors.As(err, &pgErr) && pgErr.Code == "23514":
		// service_directory_code_is_a_code: an empty or over-long code.
		httpx.Error(w, http.StatusBadRequest, "a service code must be 1 to 128 characters")
	default:
		slog.Error("profile: could not publish a service", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "failed to publish the service")
	}
}

func (h *Handlers) HandleWithdrawService(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	switch err := h.WithdrawService(r.Context(), claims.WorkspaceID, chi.URLParam(r, "id")); {
	case err == nil:
		audit.Record(r.Context(), claims.WorkspaceID, claims.UserID, "service.withdrawn", "service_directory",
			map[string]any{"id": chi.URLParam(r, "id")})
		httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	case errors.Is(err, ErrNoSuchService):
		httpx.Error(w, http.StatusNotFound, err.Error())
	default:
		slog.Error("profile: could not withdraw a published service", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "failed to withdraw the service")
	}
}
