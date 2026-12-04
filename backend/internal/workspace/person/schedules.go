/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * «Work»'s schedules: a task the person wants started at a set time — every
 * weekday at 08:40, every Friday, once. When one is due, StartSchedules makes
 * it a task (person_tasks, origin 'schedule') and rings the person's bell; the
 * page answers it when the person opens it (frontends/modern/src/features/work).
 */

package person

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/async"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// Schedule is one.
type Schedule struct {
	ID        string     `json:"id"`
	Prompt    string     `json:"prompt"`
	Cadence   string     `json:"cadence"`
	AtTime    string     `json:"at_time"`
	Timezone  string     `json:"timezone"`
	Enabled   bool       `json:"enabled"`
	NextRunAt *time.Time `json:"next_run_at"`
	LastRunAt *time.Time `json:"last_run_at"`
	LastTask  *string    `json:"last_task"`
}

const scheduleColumns = `id::text, prompt, cadence, at_time, timezone, enabled, next_run_at, last_run_at, last_task::text`

func scanSchedule(row pgx.Row) (Schedule, error) {
	var k Schedule
	err := row.Scan(&k.ID, &k.Prompt, &k.Cadence, &k.AtTime, &k.Timezone, &k.Enabled, &k.NextRunAt, &k.LastRunAt, &k.LastTask)
	return k, err
}

// nextRun is the first time after `after` a schedule is due, or nil when it is
// not due again (a «once» that has run).
func nextRun(cadence, atTime, timezone string, after time.Time, ran bool) *time.Time {
	loc, err := time.LoadLocation(timezone)
	if err != nil {
		loc = time.UTC
	}
	var hour, minute int
	if t, err := time.Parse("15:04", atTime); err == nil {
		hour, minute = t.Hour(), t.Minute()
	}
	local := after.In(loc)
	at := time.Date(local.Year(), local.Month(), local.Day(), hour, minute, 0, 0, loc)
	if !at.After(after) {
		at = at.AddDate(0, 0, 1)
	}
	switch cadence {
	case "once":
		if ran {
			return nil
		}
	case "weekdays":
		for at.Weekday() == time.Saturday || at.Weekday() == time.Sunday {
			at = at.AddDate(0, 0, 1)
		}
	case "weekly":
		// The weekday it was made on is its day: a week after the first run.
		if ran {
			at = time.Date(local.Year(), local.Month(), local.Day(), hour, minute, 0, 0, loc).AddDate(0, 0, 7)
		}
	case "monthly":
		if ran {
			// The same day next month, or that month's last when it has no such
			// day. AddDate(0, 1, 0) makes 31 January «31 February», which is
			// 3 March: February was missed.
			last := time.Date(local.Year(), local.Month()+2, 0, 0, 0, 0, 0, time.UTC).Day()
			at = time.Date(local.Year(), local.Month()+1, min(local.Day(), last), hour, minute, 0, 0, loc)
		}
	}
	return &at
}

func validSchedule(prompt, cadence, atTime, timezone string) error {
	if strings.TrimSpace(prompt) == "" || utf8.RuneCountInString(prompt) > 20000 {
		return invalid("a schedule needs a task of at most 20 000 characters")
	}
	switch cadence {
	case "once", "daily", "weekdays", "weekly", "monthly":
	default:
		return invalid("cadence is once, daily, weekdays, weekly or monthly")
	}
	if _, err := time.Parse("15:04", atTime); err != nil || len(atTime) != 5 {
		return invalid("at_time is HH:MM")
	}
	if _, err := time.LoadLocation(timezone); err != nil {
		return invalid("unknown timezone")
	}
	return nil
}

// HandleSchedules lists (GET) or makes one (POST {prompt, cadence, at_time, timezone}).
func (s *Store) HandleSchedules(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	if r.Method == http.MethodPost {
		var req struct {
			Prompt   string `json:"prompt"`
			Cadence  string `json:"cadence"`
			AtTime   string `json:"at_time"`
			Timezone string `json:"timezone"`
		}
		if httpx.DecodeLimited(r, &req, 64<<10) != nil {
			httpx.Error(w, http.StatusBadRequest, "invalid schedule")
			return
		}
		if req.Timezone == "" {
			req.Timezone = "Asia/Ulaanbaatar"
		}
		if err := validSchedule(req.Prompt, req.Cadence, req.AtTime, req.Timezone); err != nil {
			workFailure(w, r, err, "keep the schedule")
			return
		}
		next := nextRun(req.Cadence, req.AtTime, req.Timezone, time.Now(), false)
		k, err := scanSchedule(s.db.QueryRow(r.Context(),
			`INSERT INTO registry.person_schedules (user_id, prompt, cadence, at_time, timezone, next_run_at)
			 VALUES ($1, $2, $3, $4, $5, $6) RETURNING `+scheduleColumns,
			userID, strings.TrimSpace(req.Prompt), req.Cadence, req.AtTime, req.Timezone, next))
		if err != nil {
			workFailure(w, r, err, "keep the schedule")
			return
		}
		httpx.JSON(w, http.StatusCreated, k)
		return
	}
	rows, err := s.db.Query(r.Context(),
		`SELECT `+scheduleColumns+` FROM registry.person_schedules WHERE user_id = $1 ORDER BY created_at`, userID)
	if err != nil {
		workFailure(w, r, err, "read the schedules")
		return
	}
	// CollectRows reports a stream that failed partway; a bare rows.Next() loop
	// reads that as a clean end and shows a short list as the whole one.
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Schedule, error) { return scanSchedule(row) })
	if err != nil {
		workFailure(w, r, err, "read the schedules")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"items": list})
}

// HandleSchedule switches one on or off (PATCH {enabled}), deletes it
// (DELETE), or runs it now (POST …/run): a task, as if it were due.
func (s *Store) HandleSchedule(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	switch {
	case r.Method == http.MethodDelete:
		if _, err := s.db.Exec(r.Context(), `DELETE FROM registry.person_schedules WHERE user_id = $1 AND id = $2`, userID, id); err != nil {
			workFailure(w, r, err, "delete the schedule")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/run"):
		k, err := scanSchedule(s.db.QueryRow(r.Context(),
			`SELECT `+scheduleColumns+` FROM registry.person_schedules WHERE user_id = $1 AND id = $2`, userID, id))
		if err != nil {
			workFailure(w, r, err, "run the schedule")
			return
		}
		task, err := s.runSchedule(r.Context(), userID, k, false)
		if err != nil {
			workFailure(w, r, err, "run the schedule")
			return
		}
		httpx.JSON(w, http.StatusCreated, task)
	default:
		var req struct {
			Enabled *bool `json:"enabled"`
		}
		if httpx.DecodeLimited(r, &req, 4<<10) != nil || req.Enabled == nil {
			httpx.Error(w, http.StatusBadRequest, "enabled is required")
			return
		}
		k, err := scanSchedule(s.db.QueryRow(r.Context(),
			`SELECT `+scheduleColumns+` FROM registry.person_schedules WHERE user_id = $1 AND id = $2`, userID, id))
		if err != nil {
			workFailure(w, r, err, "keep the schedule")
			return
		}
		var next *time.Time
		if *req.Enabled {
			next = nextRun(k.Cadence, k.AtTime, k.Timezone, time.Now(), false)
		}
		k, err = scanSchedule(s.db.QueryRow(r.Context(),
			`UPDATE registry.person_schedules SET enabled = $3, next_run_at = $4 WHERE user_id = $1 AND id = $2 RETURNING `+scheduleColumns,
			userID, id, *req.Enabled, next))
		if err != nil {
			workFailure(w, r, err, "keep the schedule")
			return
		}
		httpx.JSON(w, http.StatusOK, k)
	}
}

// runSchedule makes a schedule's task and tells the person. `due` moves the
// schedule on to its next time; running it by hand does not.
func (s *Store) runSchedule(ctx context.Context, userID string, k Schedule, due bool) (Task, error) {
	task, err := s.createTask(ctx, userID, k.Prompt, "schedule", "")
	if err != nil {
		return Task{}, err
	}
	if due {
		next := nextRun(k.Cadence, k.AtTime, k.Timezone, time.Now(), true)
		_, err = s.db.Exec(ctx,
			`UPDATE registry.person_schedules SET last_run_at = now(), last_task = $2, next_run_at = $3, enabled = enabled AND $3::timestamptz IS NOT NULL
			  WHERE id = $1`, k.ID, task.ID, next)
	} else {
		_, err = s.db.Exec(ctx, `UPDATE registry.person_schedules SET last_run_at = now(), last_task = $2 WHERE id = $1`, k.ID, task.ID)
	}
	if err != nil {
		return Task{}, err
	}
	_ = s.Notify(ctx, nexus.Notification{
		UserID: userID, App: "work", Key: "schedule-" + task.ID, Kind: "work.scheduled",
		Title: map[string]string{"mn": "Хуваарьт ажил эхэллээ", "en": "A scheduled task started"},
		Body:  map[string]string{"mn": task.Title, "en": task.Title},
		Link:  "/work/t/" + task.ID,
	})
	return task, nil
}

// StartSchedules runs due schedules once a minute until ctx ends. Several
// API processes may run it: a due row is taken with SKIP LOCKED, so each is
// started once.
func (s *Store) StartSchedules(ctx context.Context) {
	async.Every(ctx, "work-schedules", time.Minute, func(ctx context.Context) error {
		return s.runDueSchedules(ctx)
	})
}

// runDueSchedules starts up to 50 due schedules. No due row ends the run
// quietly; any other database error is returned so the loop logs it.
func (s *Store) runDueSchedules(ctx context.Context) error {
	for range 50 {
		tx, err := s.db.Begin(ctx)
		if err != nil {
			return fmt.Errorf("begin schedule tx: %w", err)
		}
		var userID string
		k, err := func() (Schedule, error) {
			row := tx.QueryRow(ctx,
				`SELECT user_id::text, `+scheduleColumns+` FROM registry.person_schedules
				  WHERE enabled AND next_run_at <= now() ORDER BY next_run_at LIMIT 1 FOR UPDATE SKIP LOCKED`)
			var k Schedule
			err := row.Scan(&userID, &k.ID, &k.Prompt, &k.Cadence, &k.AtTime, &k.Timezone, &k.Enabled, &k.NextRunAt, &k.LastRunAt, &k.LastTask)
			return k, err
		}()
		if err != nil {
			_ = tx.Rollback(ctx)
			if errors.Is(err, pgx.ErrNoRows) {
				return nil
			}
			return fmt.Errorf("take due schedule: %w", err)
		}
		// Moved on inside the lock, so no other process takes it again.
		next := nextRun(k.Cadence, k.AtTime, k.Timezone, time.Now(), true)
		if _, err := tx.Exec(ctx,
			`UPDATE registry.person_schedules SET next_run_at = $2, enabled = enabled AND $2::timestamptz IS NOT NULL WHERE id = $1`,
			k.ID, next); err != nil {
			_ = tx.Rollback(ctx)
			return fmt.Errorf("advance schedule %s: %w", k.ID, err)
		}
		if err := tx.Commit(ctx); err != nil {
			return fmt.Errorf("commit schedule %s: %w", k.ID, err)
		}
		if _, err := s.runSchedule(ctx, userID, k, false); err != nil {
			slog.Warn("a scheduled task did not start", "schedule", k.ID, "error", err)
		}
	}
	return nil
}
