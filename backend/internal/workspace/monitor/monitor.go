/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package monitor is what an organisation or a person may know of their own
// workspace, live: named series the reports screen draws as cards, and the
// users' Grafana (deploy/grafana) reads for the detail.
//
// Names cross the wire, never a query — the console's /metrics/series, for a
// tenant. And never an organisation: who asks and for which workspace is read
// from the session, or from the person's own token when the users' Grafana
// asks. An address or a dashboard variable can only narrow what that allows.
//
// Every query runs on a connection bound to that workspace (dbguard), so row
// security holds the line under each WHERE here.
package monitor

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// Every is how often a card is read again.
const Every = 30 * time.Second

// Tokens is the authorization server, asked whose a token of the users'
// Grafana is (ssoprovider.ClientUser).
type Tokens interface {
	ClientUser(ctx context.Context, token, clientID string) (userID, tenantID string, ok bool)
}

type Handlers struct {
	db     *pgxpool.Pool
	tokens Tokens
	conf   Config
	boards catalog
}

func New(db *pgxpool.Pool, tokens Tokens, conf Config) *Handlers {
	return &Handlers{db: db, tokens: tokens, conf: conf}
}

// who is the one asking, in the workspace they ask about.
type who struct {
	user, tenant, name string
	// org: the workspace is an organisation; admin: they administer it.
	org, admin bool
}

// scopes are the reaches this person may ask for: their own figures anywhere,
// the organisation's whole for its administrator.
// ponytail: the organisation's reach is the administrator's alone; a permission of its own when a role must hold it.
func (w who) scopes() []string {
	if w.tenant == "" {
		return []string{}
	}
	if w.org && w.admin {
		return []string{"me", "org"}
	}
	return []string{"me"}
}

// whoIn reads what a person is in a workspace now: their membership still
// stands, and whether they administer it. Not a member (any more): nobody.
func (h *Handlers) whoIn(ctx context.Context, user, tenant string) (who, bool) {
	w := who{user: user, tenant: tenant}
	var kind string
	var member bool
	err := h.db.QueryRow(ctx,
		`SELECT t.kind, t.name,
		        (t.kind = 'personal' AND t.owner_user_id = $2::uuid)
		          OR EXISTS (SELECT 1 FROM workspace.memberships m
		                      WHERE m.tenant_id = t.id AND m.user_id = $2::uuid AND m.active),
		        EXISTS (SELECT 1 FROM workspace.memberships m
		                 WHERE m.tenant_id = t.id AND m.user_id = $2::uuid AND m.active AND `+auth.HoldsAdminSQL+`)
		   FROM registry.tenants t
		  WHERE t.id = $1::uuid AND t.suspended_at IS NULL`, tenant, user).Scan(&kind, &w.name, &member, &w.admin)
	if err != nil || !member {
		return who{}, false
	}
	w.org = kind == "organisation"
	return w, true
}

type whoKey struct{}

func whoOf(r *http.Request) who { w, _ := r.Context().Value(whoKey{}).(who); return w }

// session puts the session's person and workspace where the handlers read them.
func (h *Handlers) session(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		claims, ok := auth.RequireUser(w, r)
		if !ok {
			return
		}
		var asking who
		if claims.WorkspaceID != "" {
			if asking, ok = h.whoIn(r.Context(), claims.UserID, claims.WorkspaceID); !ok {
				httpx.Error(w, http.StatusForbidden, "forbidden")
				return
			}
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), whoKey{}, asking)))
	})
}

// bearer is the users' Grafana asking with the signed-in person's own token
// (its «Forward OAuth identity»). Only a token this platform issued to that
// one client, to a person, still live, is answered — and from then on the
// connection is bound to the token's workspace as a session's would be.
func (h *Handlers) bearer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if token = strings.TrimSpace(token); !ok || token == "" || !h.conf.On() {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		user, tenant, ok := h.tokens.ClientUser(r.Context(), token, ClientID)
		if !ok {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		ctx := nexus.WithWorkspaceID(nexus.WithUser(r.Context(), nexus.UserClaims{UserID: user, WorkspaceID: tenant}), tenant)
		asking, ok := h.whoIn(ctx, user, tenant)
		if !ok {
			httpx.Error(w, http.StatusForbidden, "forbidden")
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(ctx, whoKey{}, asking)))
	})
}

// scope is one question's reach: whose rows, since when, in what steps.
type scope struct {
	who                who
	kind               string // me | org
	rng                string
	since, prev, until time.Time
	step               string // a Postgres interval
}

// ranges are the windows a card or a dashboard may ask for, and the step each is drawn in.
var ranges = map[string]struct {
	back time.Duration
	step string
	unit time.Duration
}{
	"24h": {24 * time.Hour, "1 hour", time.Hour},
	"7d":  {7 * 24 * time.Hour, "1 day", 24 * time.Hour},
	"30d": {30 * 24 * time.Hour, "1 day", 24 * time.Hour},
}

type refusal struct {
	status  int
	message string
}

var (
	errScope   = &refusal{http.StatusForbidden, "forbidden"}
	errUnknown = &refusal{http.StatusBadRequest, "unknown series or range"}
)

// scopeOf reads ?scope= and ?range= and refuses what this person may not ask.
func scopeOf(r *http.Request) (scope, *refusal) {
	asking := whoOf(r)
	s := scope{who: asking, kind: r.URL.Query().Get("scope"), rng: r.URL.Query().Get("range")}
	allowed := asking.scopes()
	if s.kind == "" && len(allowed) > 0 {
		s.kind = allowed[0]
	}
	if !slices.Contains(allowed, s.kind) {
		return s, errScope
	}
	if s.rng == "" {
		s.rng = "24h"
	}
	win, ok := ranges[s.rng]
	if !ok {
		return s, errUnknown
	}
	s.until = time.Now().UTC().Truncate(win.unit).Add(win.unit)
	s.since, s.step = s.until.Add(-win.back), win.step
	s.prev = s.since.Add(-win.back)
	return s, nil
}

func (s scope) args() pgx.NamedArgs {
	return pgx.NamedArgs{"tenant": s.who.tenant, "me": s.who.user,
		"since": s.since, "prev": s.prev, "until": s.until, "step": s.step}
}

// Line is one line of a series: unix seconds and a value at each step.
type Line struct {
	Label  string       `json:"label"`
	Points [][2]float64 `json:"points"`
}

// Series is one named series as it is answered: the figure now, what to make
// of it, and its line over the window.
type Series struct {
	Name  string `json:"name"`
	Label string `json:"label"`
	Unit  string `json:"unit"`
	// Measured false: nothing to say (no limit set) — never drawn as a zero.
	Measured bool     `json:"measured"`
	Value    *float64 `json:"value"`
	// Prev is the same figure over the window before this one, where that means something.
	Prev *float64 `json:"prev,omitempty"`
	// Tone: ok | warn | bad.
	Tone  string `json:"tone"`
	Note  string `json:"note,omitempty"`
	Lines []Line `json:"lines"`
	Error string `json:"error,omitempty"`
}

// read answers the named series for a scope: an unknown name refuses the whole
// question, one that fails says so in its own place, and one of another reach
// is left out as if it did not exist.
// ponytail: every question is two queries, no cache; keep answers for Every per (workspace, person, scope, range) if dashboards load the database.
func (h *Handlers) read(ctx context.Context, s scope, names []string, lang int) ([]Series, *refusal) {
	if len(names) == 0 || len(names) > 12 {
		return nil, errUnknown
	}
	out := []Series{}
	for _, name := range names {
		def, ok := series[name]
		if !ok {
			return nil, errUnknown
		}
		if def.scope != s.kind {
			continue
		}
		o := Series{Name: name, Label: def.label[lang], Unit: def.unit[lang], Lines: []Line{}}
		qctx, cancel := context.WithTimeout(ctx, 5*time.Second)
		err := def.read(qctx, h.db, s, &o, lang)
		cancel()
		if err != nil {
			o = Series{Name: name, Label: o.Label, Unit: o.Unit, Lines: []Line{}, Error: "could not read"}
		}
		out = append(out, o)
	}
	return out, nil
}

func lang(r *http.Request) int {
	if nexus.LocaleFromRequest(r) == "en" {
		return 1
	}
	return 0
}

// asked is the scope and the named series of one request, or the refusal already written.
func (h *Handlers) asked(w http.ResponseWriter, r *http.Request) (scope, []Series, bool) {
	s, no := scopeOf(r)
	var out []Series
	if no == nil {
		names := strings.FieldsFunc(r.URL.Query().Get("names"), func(c rune) bool { return c == ',' || c == ' ' })
		out, no = h.read(r.Context(), s, names, lang(r))
	}
	if no != nil {
		httpx.Error(w, no.status, no.message)
		return s, nil, false
	}
	return s, out, true
}

// handleSeries answers GET …/series?names=a,b&range=24h|7d|30d&scope=me|org.
func (h *Handlers) handleSeries(w http.ResponseWriter, r *http.Request) {
	if s, out, ok := h.asked(w, r); ok {
		httpx.JSON(w, http.StatusOK, map[string]any{"range": s.rng, "scope": s.kind, "series": out})
	}
}

// handlePoints is the same, flat, as a dashboard's panel takes it: a row for each point of each line.
func (h *Handlers) handlePoints(w http.ResponseWriter, r *http.Request) {
	_, answered, ok := h.asked(w, r)
	if !ok {
		return
	}
	type row struct {
		Time  int64   `json:"time"`
		Name  string  `json:"name"`
		Value float64 `json:"value"`
	}
	out := []row{}
	for _, o := range answered {
		for _, l := range o.Lines {
			for _, p := range l.Points {
				out = append(out, row{Time: int64(p[0]) * 1000, Name: l.Label, Value: p[1]})
			}
		}
	}
	httpx.JSON(w, http.StatusOK, out)
}

// handleStats is the same again as a table of figures: one row for each series that has something to say.
func (h *Handlers) handleStats(w http.ResponseWriter, r *http.Request) {
	_, answered, ok := h.asked(w, r)
	if !ok {
		return
	}
	type row struct {
		Name  string   `json:"name"`
		Label string   `json:"label"`
		Value *float64 `json:"value"`
		Unit  string   `json:"unit"`
		Tone  string   `json:"tone"`
		Note  string   `json:"note"`
	}
	out := []row{}
	for _, o := range answered {
		if o.Measured {
			out = append(out, row{o.Name, o.Label, o.Value, o.Unit, o.Tone, o.Note})
		}
	}
	httpx.JSON(w, http.StatusOK, out)
}

// handleWhoami says whose figures a dashboard is showing — the workspace the token names — and what may be asked.
func (h *Handlers) handleWhoami(w http.ResponseWriter, r *http.Request) {
	asking := whoOf(r)
	httpx.JSON(w, http.StatusOK, []map[string]any{{"workspace": asking.name, "organisation": asking.org,
		"scopes": strings.Join(asking.scopes(), ",")}})
}

// Routes are a session's own (the reports screen's cards), inside the authenticated group.
func (h *Handlers) Routes(r chi.Router) {
	r.Route("/monitoring", func(r chi.Router) {
		r.Use(h.session)
		r.Get("/series", h.handleSeries)
		r.Get("/cards", h.handleCards)
		r.Get("/open/{uid}", h.handleOpen)
	})
}

// GrafanaRoutes are the users' Grafana's: the person's token, no session.
func (h *Handlers) GrafanaRoutes(r chi.Router) {
	r.Route("/monitoring/grafana", func(r chi.Router) {
		r.Use(nexus.RateLimit(600, 120), h.bearer)
		r.Get("/whoami", h.handleWhoami)
		r.Get("/series", h.handleSeries)
		r.Get("/points", h.handlePoints)
		r.Get("/stats", h.handleStats)
	})
}
