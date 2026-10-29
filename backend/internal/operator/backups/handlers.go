/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package backups is what has been kept: platform_backups and the restore
// test. What has been shipped — the deploy workflow and the core update — is
// internal/operator/releases, which this package was until the split.
//
// It stands on internal/operator/operator, which decides who is asking and
// records what they did; nothing in this plane stands on this package.
package backups

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Service is this screen. The console core it holds decides who is asking and
// records what they did; every screen holds the same one.
type Service struct {
	op *operator.Console
	db *pgxpool.Pool
}

// New builds it. It performs no I/O.
func New(op *operator.Console, db *pgxpool.Pool) *Service {
	return &Service{op: op, db: db}
}

// Status is what the console shows about the thing nobody thinks about
// until the morning they need it.
type Status struct {
	// Configured is false when nothing has ever reported a backup, which is
	// the state a deployment that never installed the cron job is in — and it
	// is shown as a warning rather than as an empty panel.
	Configured bool `json:"configured"`
	// Read is false when the status could not be read at all — not the same
	// thing as "nothing ever reported a backup", and not shown as it.
	Read         bool       `json:"read"`
	LastBackupAt *time.Time `json:"last_backup_at"`
	LastSizeMB   float64    `json:"last_size_mb"`
	LastOK       bool       `json:"last_ok"`
	LastDetail   string     `json:"last_detail"`
	// LastRestoreTestAt is recorded by hand. An untested backup is not a
	// backup, and the only way to know it has been tested is that somebody
	// says so.
	LastRestoreTestAt *time.Time `json:"last_restore_test_at"`
}

// StatusOf is what the health screen shows about what has been kept.
func (s *Service) StatusOf(ctx context.Context) Status {
	status := Status{}
	ctx = operator.Scoped(ctx)

	var size *int64
	err := s.db.QueryRow(ctx,
		`SELECT started_at, size_bytes, ok, detail FROM operator.platform_backups
		  WHERE kind = 'backup' ORDER BY started_at DESC LIMIT 1`).
		Scan(&status.LastBackupAt, &size, &status.LastOK, &status.LastDetail)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		status.Read = true
		return status
	case err != nil:
		slog.Warn("control plane: could not read the backup status", "error", err)
		return status
	}
	status.Read, status.Configured = true, true
	if size != nil {
		status.LastSizeMB = float64(*size) / (1024 * 1024)
	}

	if err := s.db.QueryRow(ctx,
		`SELECT started_at FROM operator.platform_backups
		  WHERE kind = 'restore_test' ORDER BY started_at DESC LIMIT 1`).
		Scan(&status.LastRestoreTestAt); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		slog.Warn("control plane: could not read the restore tests", "error", err)
	}
	return status
}

// Entry is one line of the backup history: a run of the script, or a restore
// test somebody wrote down.
type Entry struct {
	ID         string     `json:"id"`
	Kind       string     `json:"kind"`
	StartedAt  time.Time  `json:"started_at"`
	FinishedAt *time.Time `json:"finished_at"`
	SizeMB     float64    `json:"size_mb"`
	OK         bool       `json:"ok"`
	Detail     string     `json:"detail"`
	// RecordedBy is the operator who wrote the line by hand, empty for the
	// script's own rows.
	RecordedBy string `json:"recorded_by"`
}

// History is the last of them, newest first.
//
// The health screen shows the latest of each kind, which answers "was there a
// backup last night". It does not answer "has this ever failed", and that is
// the question somebody asks the morning they need one.
func (s *Service) History(ctx context.Context, limit int) ([]Entry, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	rows, err := s.db.Query(operator.Scoped(ctx),
		`SELECT id::text, kind, started_at, finished_at, size_bytes, ok, detail,
		        COALESCE(recorded_by::text, '')
		   FROM operator.platform_backups
		  ORDER BY started_at DESC LIMIT $1`, limit)
	if err != nil {
		return nil, fmt.Errorf("control plane: read the backup history: %w", err)
	}
	defer rows.Close()

	history := make([]Entry, 0, 16)
	for rows.Next() {
		var entry Entry
		var size *int64
		if err := rows.Scan(&entry.ID, &entry.Kind, &entry.StartedAt, &entry.FinishedAt,
			&size, &entry.OK, &entry.Detail, &entry.RecordedBy); err != nil {
			return nil, fmt.Errorf("control plane: read a backup row: %w", err)
		}
		if size != nil {
			entry.SizeMB = float64(*size) / (1024 * 1024)
		}
		history = append(history, entry)
	}
	return history, rows.Err()
}

func (s *Service) handleHistory(w http.ResponseWriter, r *http.Request) {
	limit := 50
	if raw := r.URL.Query().Get("limit"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil {
			limit = parsed
		}
	}
	history, err := s.History(r.Context(), limit)
	if err != nil {
		operator.Fail(w, err, "could not read the backup history")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"backups": history, "status": s.StatusOf(r.Context())})
}

// RecordRestoreTest writes down that somebody restored a backup and it worked.
func (s *Service) RecordRestoreTest(ctx context.Context, sess operator.Session, detail, reason string) error {
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "backup.restore_test",
		TargetType: "platform",
		TargetID:   "backups",
		Reason:     reason,
		After:      map[string]any{"detail": detail},
	}, func(ctx context.Context, tx pgx.Tx) error {
		_, err := tx.Exec(ctx,
			`INSERT INTO operator.platform_backups (kind, finished_at, ok, detail, recorded_by)
			 VALUES ('restore_test', NOW(), TRUE, $1, $2::uuid)`, detail, sess.ID)
		return err
	})
}

func (s *Service) handleRestoreTest(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		operator.Reasoned
		Detail string `json:"detail"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.RecordRestoreTest(r.Context(), sess, body.Detail, body.Reason); err != nil {
		operator.Fail(w, err, "could not record the restore test")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "recorded"})
}

// Routes are this screen's, mounted on the console's signed-in group. The
// capability each one asks for is the decision about who may see or do it.
func (s *Service) Routes(r chi.Router) {
	r.With(s.op.RequireCapability(operator.CapSettingsWrite)).
		Post("/backups/restore-test", s.handleRestoreTest)
	r.With(s.op.RequireCapability(operator.CapTenantRead)).
		Get("/backups", s.handleHistory)
}
