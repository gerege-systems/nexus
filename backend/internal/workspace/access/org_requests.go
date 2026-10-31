/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package access

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
)

// An organisation's own «Хүсэлт» (docs/REQUESTS.md, migration 00176): in its
// Inbox what citizens asked of it through any app — their copies name it as
// the provider — and in its Outbox what it asked of citizens, the "ask"
// notifications it sent. Read by whoever answers its join requests.
// ponytail: one permission for every request; a permission per app's queue
// when an organisation needs to split who answers what.

// OrgRequest is one row of either list.
type OrgRequest struct {
	ID string `json:"id"`
	// App is the app it came through, by id.
	App   string `json:"app"`
	Title string `json:"title"`
	// Code is the service asked for and Ref the app's own id for it (Inbox:
	// a join request's id, which the queue decides by); Link where it is answered (Outbox).
	Code string `json:"code,omitempty"`
	Ref  string `json:"ref,omitempty"`
	// Screen is the app's page for the request; Decide its simple-decision API
	// (nexus.PersonItem.Screen, Decide), empty where the app gave none.
	Screen string `json:"screen,omitempty"`
	Decide string `json:"decide,omitempty"`
	Link   string `json:"link,omitempty"`
	Status string `json:"status"`
	Answer string `json:"answer,omitempty"`
	// Party is the citizen: who asked (Inbox), or who was asked (Outbox).
	Party      string    `json:"party"`
	PartyEmail string    `json:"party_email"`
	At         time.Time `json:"at"`
}

// HandleOrgInbox answers GET /admin/requests/inbox.
func (h *Handlers) HandleOrgInbox(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	rows, err := h.db.Query(r.Context(),
		`SELECT id::text, source_app, source_ref, code, status, answer, updated_at, requester_name, requester_email, screen, decide
		   FROM registry.organisation_inbox($1::uuid)`, claims.WorkspaceID)
	h.answerRequests(w, rows, err, func(row pgx.CollectableRow) (OrgRequest, error) {
		var o OrgRequest
		err := row.Scan(&o.ID, &o.App, &o.Ref, &o.Code, &o.Status, &o.Answer, &o.At, &o.Party, &o.PartyEmail, &o.Screen, &o.Decide)
		o.Title = o.Code
		return o, err
	})
}

// HandleOrgOutbox answers GET /admin/requests/outbox: seen or not, as the citizen's bell has it.
func (h *Handlers) HandleOrgOutbox(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	rows, err := h.db.Query(r.Context(),
		`SELECT id::text, app_id, title, link, created_at, read_at IS NOT NULL, recipient_name, recipient_email
		   FROM registry.organisation_outbox($1::uuid, $2)`, claims.WorkspaceID, config.LocaleFromRequest(r))
	h.answerRequests(w, rows, err, func(row pgx.CollectableRow) (OrgRequest, error) {
		var o OrgRequest
		var seen bool
		err := row.Scan(&o.ID, &o.App, &o.Title, &o.Link, &o.At, &seen, &o.Party, &o.PartyEmail)
		o.Status = "PENDING"
		if seen {
			o.Status = "SEEN"
		}
		return o, err
	})
}

func (h *Handlers) answerRequests(w http.ResponseWriter, rows pgx.Rows, err error, scan pgx.RowToFunc[OrgRequest]) {
	var out []OrgRequest
	if err == nil {
		out, err = pgx.CollectRows(rows, scan)
	}
	if err != nil {
		slog.Error("access: could not list the organisation's requests", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "failed to list the requests")
		return
	}
	if out == nil {
		out = []OrgRequest{}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"requests": out})
}
