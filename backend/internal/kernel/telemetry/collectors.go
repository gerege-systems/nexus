/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Saturation collectors: the database pool. client_golang registers the Go
 * runtime and process collectors on the default registry by itself.
 */

package telemetry

import (
	"log/slog"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/prometheus/client_golang/prometheus"
)

// RegisterPoolCollector exports pgxpool.Stat.
//
// Read at scrape time: the same numbers a sampler on a ticker would give,
// without a goroutine and without a lag between the spike and the scrape that
// shows it. pgxpool.Stat is a cheap snapshot of counters the pool already
// maintains.
//
// A nil pool registers nothing rather than panicking: a test server may have no
// database at all. Registering twice is reported rather than fatal — the
// process has one pool and calls this once, a second call is a wiring mistake
// in a test, and taking the server down over a metric would be a worse outcome
// than a log line.
func RegisterPoolCollector(pool *pgxpool.Pool) {
	if pool == nil {
		return
	}
	gauge := func(name, help string, read func(*pgxpool.Stat) float64) prometheus.Collector {
		return prometheus.NewGaugeFunc(prometheus.GaugeOpts{Name: name, Help: help},
			func() float64 { return read(pool.Stat()) })
	}
	counter := func(name, help string, read func(*pgxpool.Stat) float64) prometheus.Collector {
		return prometheus.NewCounterFunc(prometheus.CounterOpts{Name: name, Help: help},
			func() float64 { return read(pool.Stat()) })
	}
	for _, c := range []prometheus.Collector{
		gauge("pgxpool_acquired_conns", "Connections currently held by a caller",
			func(s *pgxpool.Stat) float64 { return float64(s.AcquiredConns()) }),
		gauge("pgxpool_idle_conns", "Connections open and waiting to be handed out",
			func(s *pgxpool.Stat) float64 { return float64(s.IdleConns()) }),
		gauge("pgxpool_total_conns", "Connections the pool is holding, idle and acquired together",
			func(s *pgxpool.Stat) float64 { return float64(s.TotalConns()) }),
		gauge("pgxpool_max_conns", "Ceiling the pool was configured with",
			func(s *pgxpool.Stat) float64 { return float64(s.MaxConns()) }),
		counter("pgxpool_empty_acquire_total", "Acquisitions that had to wait because the pool was empty",
			func(s *pgxpool.Stat) float64 { return float64(s.EmptyAcquireCount()) }),
		counter("pgxpool_canceled_acquire_total", "Acquisitions abandoned because the caller's context ended first",
			func(s *pgxpool.Stat) float64 { return float64(s.CanceledAcquireCount()) }),
		counter("pgxpool_acquire_duration_seconds_total", "Time callers have spent waiting for a connection",
			func(s *pgxpool.Stat) float64 { return s.AcquireDuration().Seconds() }),
	} {
		if err := prometheus.Register(c); err != nil {
			slog.Warn("telemetry: could not export database pool statistics", "error", err)
			return
		}
	}
}
