/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package dwh is the console's data warehouse: the marts the BI screen draws
// and the AI screen asks, and the loader that keeps them.
//
// The warehouse is the `dwh` schema (migration 00166), not a copy of the
// operational tables: one organisation is one row, one day of one metric is one
// row. The loader rewrites every mart from its sources on the platform path,
// hourly and when an operator asks; the screens only ever read.
//
// Three roles touch it, each to its own extent: the loader (the login role)
// writes, the BI screen reads as the operator role, and SQL a model wrote runs
// as gerege_nexus_dwh_reader, which can see this schema and nothing else.
package dwh

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/async"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/dbguard"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Service is the warehouse's screens and its loader.
type Service struct {
	op *operator.Console
	db *pgxpool.Pool
}

// New builds it. It performs no I/O.
func New(op *operator.Console, db *pgxpool.Pool) *Service { return &Service{op: op, db: db} }

// mart is one warehouse table and the statement that fills it. A `::date` is
// the platform's day: dbguard gives every connection the platform's timezone.
type mart struct{ name, fill string }

// marts is the whole of the loading, in the order it runs. schema (ask.go)
// describes the same tables to the model; a column added here goes there too.
var marts = []mart{
	{"dim_organisation", `
		INSERT INTO dwh.dim_organisation
		SELECT t.id, t.slug, t.name, t.kind, t.sandbox, t.suspended_at IS NOT NULL,
		       t.created_at::date,
		       (SELECT count(*) FROM workspace.memberships m WHERE m.tenant_id = t.id AND m.active)
		  FROM registry.tenants t`},
	{"fact_usage_daily", `
		INSERT INTO dwh.fact_usage_daily
		SELECT day, tenant_id, metric, value FROM registry.usage_events`},
	// Platform-level events (a failed sign-in, the console's own acts) carry no
	// organisation — 00043 lets tenant_id be NULL — and the mart is per
	// organisation: they are left out, or the whole load fails on its NOT NULL.
	{"fact_activity_daily", `
		INSERT INTO dwh.fact_activity_daily
		SELECT created_at::date, tenant_id, action, count(*)
		  FROM workspace.audit_events
		 WHERE tenant_id IS NOT NULL
		 GROUP BY 1, 2, 3`},
	{"fact_growth_daily", `
		INSERT INTO dwh.fact_growth_daily
		WITH people AS (SELECT created_at::date AS day, count(*) AS n FROM registry.users GROUP BY 1),
		     joins  AS (SELECT created_at::date AS day, count(*) AS n FROM workspace.memberships GROUP BY 1),
		     orgs   AS (SELECT created_at::date AS day, count(*) AS n FROM registry.tenants GROUP BY 1)
		SELECT day, COALESCE(people.n, 0), COALESCE(joins.n, 0), COALESCE(orgs.n, 0)
		  FROM people FULL JOIN joins USING (day) FULL JOIN orgs USING (day)`},
}

// Load rewrites every mart. Each in its own transaction, so a reader sees a
// mart either as it was or as it now is, and one failing leaves the others
// fresh.
//
// ctx must be on the platform path: the sources are every organisation's.
func (s *Service) Load(ctx context.Context) error {
	var failed error
	for _, m := range marts {
		if err := s.load(ctx, m); err != nil {
			slog.Warn("dwh: could not load a mart", "mart", m.name, "error", err)
			failed = err
		}
	}
	return failed
}

func (s *Service) load(ctx context.Context, m mart) error {
	started := time.Now()
	return pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "DELETE FROM dwh."+m.name); err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, m.fill)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO dwh.loads (mart, loaded_at, rows, took_ms) VALUES ($1, NOW(), $2, $3)
			ON CONFLICT (mart) DO UPDATE SET loaded_at = EXCLUDED.loaded_at, rows = EXCLUDED.rows, took_ms = EXCLUDED.took_ms`,
			m.name, tag.RowsAffected(), time.Since(started).Milliseconds())
		return err
	})
}

// loadEvery is how stale the warehouse may get. The sources are small and the
// load is a handful of aggregates; an hour is what a dashboard opened in the
// morning can live with.
const loadEvery = time.Hour

// Start loads at startup and every loadEvery after.
func (s *Service) Start(ctx context.Context) {
	async.Go("dwh-load", func() {
		for {
			run, cancel := context.WithTimeout(ctx, 10*time.Minute)
			_ = s.Load(run)
			cancel()
			select {
			case <-ctx.Done():
				return
			case <-time.After(loadEvery):
			}
		}
	})
}

// Load is one mart's last load.
type Load struct {
	Mart     string    `json:"mart"`
	LoadedAt time.Time `json:"loaded_at"`
	Rows     int64     `json:"rows"`
	TookMS   int       `json:"took_ms"`
}

// Point is one day of a series.
type Point struct {
	Day   string `json:"day"`
	Value int64  `json:"value"`
}

// Leader is one organisation in a ranking.
type Leader struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Value int64  `json:"value"`
}

// Overview is the BI screen.
type Overview struct {
	Loads []Load `json:"loads"`

	Organisations       int64 `json:"organisations"`
	ActiveOrganisations int64 `json:"active_organisations"` // any activity in the last 30 days
	People              int64 `json:"people"`
	Members             int64 `json:"members"`
	Events30d           int64 `json:"events_30d"`

	Activity   []Point          `json:"activity"`    // events per day, last 30 days
	NewPeople  []Point          `json:"new_people"`  // per day, last 90 days
	Busiest    []Leader         `json:"busiest"`     // by events, last 30 days
	UsageMonth map[string]int64 `json:"usage_month"` // this month, per metric
}

// Overview reads the BI screen from the marts, as the operator role.
func (s *Service) Overview(ctx context.Context) (Overview, error) {
	ctx = operator.Scoped(ctx)
	out := Overview{Loads: []Load{}, Activity: []Point{}, NewPeople: []Point{}, Busiest: []Leader{}, UsageMonth: map[string]int64{}}

	rows, err := s.db.Query(ctx, `SELECT mart, loaded_at, rows, took_ms FROM dwh.loads ORDER BY mart`)
	if err != nil {
		return out, fmt.Errorf("dwh: read the loads: %w", err)
	}
	if out.Loads, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Load]); err != nil {
		return out, fmt.Errorf("dwh: read the loads: %w", err)
	}

	if err := s.db.QueryRow(ctx, `
		SELECT (SELECT count(*) FROM dwh.dim_organisation),
		       (SELECT count(DISTINCT organisation_id) FROM dwh.fact_activity_daily WHERE day > CURRENT_DATE - 30),
		       (SELECT COALESCE(sum(new_people), 0) FROM dwh.fact_growth_daily),
		       (SELECT COALESCE(sum(members), 0) FROM dwh.dim_organisation),
		       (SELECT COALESCE(sum(events), 0) FROM dwh.fact_activity_daily WHERE day > CURRENT_DATE - 30)`).
		Scan(&out.Organisations, &out.ActiveOrganisations, &out.People, &out.Members, &out.Events30d); err != nil {
		return out, fmt.Errorf("dwh: read the totals: %w", err)
	}

	// Every day of the window, the empty ones as zero: a chart that skips a
	// quiet day draws a slope through it.
	series := func(query string) ([]Point, error) {
		rows, err := s.db.Query(ctx, query)
		if err != nil {
			return nil, err
		}
		return pgx.CollectRows(rows, pgx.RowToStructByPos[Point])
	}
	if out.Activity, err = series(`
		SELECT to_char(d, 'YYYY-MM-DD'), COALESCE(sum(a.events), 0)::bigint
		  FROM generate_series(CURRENT_DATE - 29, CURRENT_DATE, '1 day') d
		  LEFT JOIN dwh.fact_activity_daily a ON a.day = d
		 GROUP BY d ORDER BY d`); err != nil {
		return out, fmt.Errorf("dwh: read the activity: %w", err)
	}
	if out.NewPeople, err = series(`
		SELECT to_char(d, 'YYYY-MM-DD'), COALESCE(g.new_people, 0)::bigint
		  FROM generate_series(CURRENT_DATE - 89, CURRENT_DATE, '1 day') d
		  LEFT JOIN dwh.fact_growth_daily g ON g.day = d
		 ORDER BY d`); err != nil {
		return out, fmt.Errorf("dwh: read the growth: %w", err)
	}

	rows, err = s.db.Query(ctx, `
		SELECT o.organisation_id::text, o.name, sum(a.events)::bigint
		  FROM dwh.fact_activity_daily a JOIN dwh.dim_organisation o USING (organisation_id)
		 WHERE a.day > CURRENT_DATE - 30
		 GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 10`)
	if err != nil {
		return out, fmt.Errorf("dwh: read the busiest: %w", err)
	}
	if out.Busiest, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Leader]); err != nil {
		return out, fmt.Errorf("dwh: read the busiest: %w", err)
	}

	// Rolled up the way each metric means, as the usage screen does: storage
	// and people are the month's peak, everything else is summed.
	rows, err = s.db.Query(ctx, `
		SELECT metric, CASE WHEN metric IN ('storage_mb', 'active_users') THEN max(day_total) ELSE sum(day_total) END::bigint
		  FROM (SELECT metric, day, sum(value) AS day_total FROM dwh.fact_usage_daily
		         WHERE day >= date_trunc('month', CURRENT_DATE) GROUP BY 1, 2) daily
		 GROUP BY 1`)
	if err != nil {
		return out, fmt.Errorf("dwh: read the usage: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var metric string
		var total int64
		if err := rows.Scan(&metric, &total); err != nil {
			return out, fmt.Errorf("dwh: read the usage: %w", err)
		}
		out.UsageMonth[metric] = total
	}
	return out, rows.Err()
}

func (s *Service) handleOverview(w http.ResponseWriter, r *http.Request) {
	overview, err := s.Overview(r.Context())
	if err != nil {
		operator.Fail(w, err, "could not read the data warehouse")
		return
	}
	httpx.JSON(w, http.StatusOK, overview)
}

// handleLoad reloads now. Recorded first, as operator.Attempt does: the load is
// not the operator role's to make, so it cannot share the audit row's
// transaction.
func (s *Service) handleLoad(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	if err := s.op.Record(r.Context(), sess, operator.Change{Action: "dwh.load", TargetType: "dwh"}, nil); err != nil {
		operator.Fail(w, err, "could not record the load")
		return
	}
	// The one step off the operator role here, behind CapSettingsWrite above.
	if err := s.Load(dbguard.OnPlatformPath(r.Context())); err != nil {
		operator.Fail(w, err, "could not load the data warehouse")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "loaded"})
}

func (s *Service) handleAsk(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Question string `json:"question"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	answer, err := s.Ask(r.Context(), body.Question)
	if err != nil {
		operator.Fail(w, err, "could not answer the question")
		return
	}
	// A question changes nothing; there is no audit row to wait for.
	operator.Unchanged(r.Context())
	httpx.JSON(w, http.StatusOK, answer)
}

// Routes are the warehouse's, on the console's signed-in group. Reading and
// asking are any operator's; reloading is a settings write.
func (s *Service) Routes(r chi.Router) {
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/dwh/overview", s.handleOverview)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Post("/dwh/ask", s.handleAsk)
	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).Post("/dwh/load", s.handleLoad)
}
