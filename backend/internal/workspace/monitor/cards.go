/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package monitor

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// The users' Grafana (deploy/grafana): a Grafana of this platform's own beside
// the app — never the operators' one, which holds every project's logs. People
// sign in to it with the platform itself (this is its OpenID provider), and
// its one data source is GrafanaRoutes, called with the signed-in person's own
// token.

// ClientID is the OAuth client the users' Grafana signs people in with
// (ssoprovider.EnsureMonitorClient).
const ClientID = "nexus-monitor"

// folder is the Grafana folder whose dashboards are the cards.
const folder = "monitor"

// Config is where the users' Grafana is. Unset, there is no live monitoring:
// the reports screen shows its reports alone.
type Config struct {
	// URL is the address people open; Inner the one this server reads the list of dashboards from.
	URL, Inner string
	// Secret is the OAuth client's; Admin reads the list of dashboards.
	Secret, Admin string
}

// ConfigFromEnv reads MONITOR_GRAFANA_URL, MONITOR_GRAFANA_INTERNAL_URL,
// MONITOR_OAUTH_SECRET and MONITOR_GRAFANA_ADMIN_PASSWORD.
func ConfigFromEnv() Config {
	env := func(k string) string { return strings.TrimRight(strings.TrimSpace(os.Getenv(k)), "/") }
	c := Config{URL: env("MONITOR_GRAFANA_URL"), Inner: env("MONITOR_GRAFANA_INTERNAL_URL"),
		Secret: env("MONITOR_OAUTH_SECRET"), Admin: env("MONITOR_GRAFANA_ADMIN_PASSWORD")}
	if c.Inner == "" {
		c.Inner = c.URL
	}
	return c
}

func (c Config) On() bool { return c.URL != "" && c.Secret != "" }

// Which cards there are is read from the users' Grafana — the dashboards of
// its folder «monitor» — so a dashboard added there is a card here with
// nothing changed in the app. A dashboard says what its card shows by its tags:
//
//	scope:org scope:me       the reaches it has an answer for
//	stat:1:members stat:2:…  its card's figures, in order (names of series.go)
//	order:1                  its place among the cards when none is in trouble
//
// Its title is the card's name and its description the question it answers.
// The figures themselves are read here, not from Grafana: the card is never
// an embedded dashboard.
type board struct {
	UID, Title, Question string
	Scopes, Stats        []string
	Order                int
}

type catalog struct {
	sync.Mutex
	at     time.Time
	boards []board
	// down: the last reading failed — the cards say so, and draw no figure.
	down bool
}

// catalogue is the dashboards there are, read from Grafana at most once a
// minute. When Grafana does not answer, the last list known is given back
// with down set.
func (h *Handlers) catalogue(ctx context.Context) ([]board, bool) {
	c := &h.boards
	c.Lock()
	defer c.Unlock()
	if time.Since(c.at) < time.Minute {
		return c.boards, c.down
	}
	boards, err := h.readCatalogue(ctx)
	c.at, c.down = time.Now(), err != nil
	if err == nil {
		c.boards = boards
	}
	return c.boards, c.down
}

func (h *Handlers) grafana(ctx context.Context, path string, out any) error {
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, h.conf.Inner+path, nil)
	if err != nil {
		return err
	}
	req.SetBasicAuth("admin", h.conf.Admin)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("grafana: %s answered %d", path, res.StatusCode)
	}
	return json.NewDecoder(res.Body).Decode(out)
}

func (h *Handlers) readCatalogue(ctx context.Context) ([]board, error) {
	var found []struct {
		UID   string   `json:"uid"`
		Title string   `json:"title"`
		Tags  []string `json:"tags"`
	}
	if err := h.grafana(ctx, "/api/search?type=dash-db&folderUIDs="+folder, &found); err != nil {
		return nil, err
	}
	out := []board{}
	for _, f := range found {
		b := boardOf(f.UID, f.Title, f.Tags)
		// A dashboard with no card (the home page, a draft) is not listed.
		if len(b.Scopes) == 0 || len(b.Stats) == 0 {
			continue
		}
		// The question is the dashboard's description, which the search does not carry.
		var full struct {
			Dashboard struct {
				Description string `json:"description"`
			} `json:"dashboard"`
		}
		if err := h.grafana(ctx, "/api/dashboards/uid/"+url.PathEscape(f.UID), &full); err != nil {
			return nil, err
		}
		b.Question = full.Dashboard.Description
		out = append(out, b)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Order < out[j].Order })
	return out, nil
}

// boardOf reads a dashboard's tags.
func boardOf(uid, title string, tags []string) board {
	b := board{UID: uid, Title: title, Order: 99}
	tags = slices.Clone(tags)
	sort.Strings(tags)
	for _, tag := range tags {
		kind, rest, _ := strings.Cut(tag, ":")
		switch kind {
		case "scope":
			b.Scopes = append(b.Scopes, rest)
		case "stat":
			if _, name, ok := strings.Cut(rest, ":"); ok {
				b.Stats = append(b.Stats, name)
			}
		case "order":
			if n, err := strconv.Atoi(rest); err == nil {
				b.Order = n
			}
		}
	}
	return b
}

// Card is a dark card: a dashboard's name and question, its figures, and the worst of their tones.
type Card struct {
	UID      string   `json:"uid"`
	Title    string   `json:"title"`
	Question string   `json:"question"`
	Tone     string   `json:"tone"`
	Stats    []Series `json:"stats"`
}

var toneRank = map[string]int{"bad": 0, "warn": 1, "ok": 2, "": 3}

// handleCards answers GET …/cards?scope=&range=: the reaches this person may
// ask for, and the cards of the one asked.
func (h *Handlers) handleCards(w http.ResponseWriter, r *http.Request) {
	asking := whoOf(r)
	out := map[string]any{"scopes": asking.scopes(), "every": int(Every.Seconds()), "live": h.conf.On(),
		"down": false, "cards": []Card{}}
	if !h.conf.On() || len(asking.scopes()) == 0 {
		httpx.JSON(w, http.StatusOK, out)
		return
	}
	s, no := scopeOf(r)
	if no != nil {
		httpx.Error(w, no.status, no.message)
		return
	}
	out["scope"], out["range"] = s.kind, s.rng
	boards, down := h.catalogue(r.Context())
	out["down"] = down
	cards := []Card{}
	for _, b := range boards {
		if !slices.Contains(b.Scopes, s.kind) {
			continue
		}
		card := Card{UID: b.UID, Title: b.Title, Question: b.Question, Stats: []Series{}}
		if !down {
			stats, no := h.read(r.Context(), s, b.Stats, lang(r))
			if no != nil {
				continue // a dashboard naming a series this server does not know: not a card
			}
			for _, o := range stats {
				if o.Measured || o.Note != "" || o.Error != "" {
					card.Stats = append(card.Stats, o)
				}
				if o.Measured && toneRank[o.Tone] < toneRank[card.Tone] {
					card.Tone = o.Tone
				}
			}
			if len(card.Stats) == 0 {
				continue
			}
		}
		cards = append(cards, card)
	}
	// What is in trouble comes first: red, then yellow, then green; each in the dashboards' own order.
	sort.SliceStable(cards, func(i, j int) bool { return toneRank[cards[i].Tone] < toneRank[cards[j].Tone] })
	out["cards"] = cards
	httpx.JSON(w, http.StatusOK, out)
}

// handleOpen answers GET …/open/{uid}?scope=&range=: writes down who opened
// which dashboard, and sends the browser to it in Grafana. Through Grafana's
// sign-in, so the token it reads with is issued anew for the workspace this
// session is in now — a person who changed organisation here never reads the
// one before there.
func (h *Handlers) handleOpen(w http.ResponseWriter, r *http.Request) {
	s, no := scopeOf(r)
	if no != nil || !h.conf.On() {
		httpx.Error(w, http.StatusNotFound, "not found")
		return
	}
	uid := chi.URLParam(r, "uid")
	boards, _ := h.catalogue(r.Context())
	if !slices.ContainsFunc(boards, func(b board) bool { return b.UID == uid && slices.Contains(b.Scopes, s.kind) }) {
		httpx.Error(w, http.StatusNotFound, "not found")
		return
	}
	nexus.Audit(r.Context(), s.who.tenant, s.who.user, "monitoring.dashboard_opened", "dashboard",
		map[string]any{"uid": uid, "scope": s.kind, "range": s.rng})
	to := "/d/" + url.PathEscape(uid) + "?" + url.Values{"var-scope": {s.kind}, "var-range": {s.rng}, "from": {"now-" + s.rng}, "to": {"now"}}.Encode() +
		// kiosk: the dashboard alone, none of Grafana's menus or bars around it (as esign; Esc leaves it).
		"&kiosk"
	http.Redirect(w, r, h.conf.URL+"/login/generic_oauth?"+url.Values{"redirectTo": {to}}.Encode(), http.StatusFound)
}
