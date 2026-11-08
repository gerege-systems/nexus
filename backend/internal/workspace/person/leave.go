/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// A founder deletes the organisation they opened, and a person their own
// account: both thirty days out, both undoable until then. The rules live in
// the SQL functions of migration 00157; this file names their refusals.

var (
	// ErrNotFounder: the organisation is not one this person founded and still
	// administers — or, for a restore, not one they themselves scheduled.
	ErrNotFounder = errors.New("only the person who founded this organisation may do that")
	// ErrAlreadyScheduled: the organisation is already on its way out.
	ErrAlreadyScheduled = errors.New("this organisation is already scheduled for deletion")
)

// SoleAdminError refuses an account deletion that would leave organisations
// with nobody to run them.
type SoleAdminError struct{ Organisations string }

func (e *SoleAdminError) Error() string {
	return "you are the root or the only admin of " + e.Organisations + "; delete it or name another admin first"
}

// FoundedOrganisation is one organisation this person opened.
type FoundedOrganisation struct {
	ID                  string     `json:"id"`
	Name                string     `json:"name"`
	Slug                string     `json:"slug"`
	DeletionScheduledAt *time.Time `json:"deletion_scheduled_at"`
	Restorable          bool       `json:"restorable"`
}

// FoundedOrganisations lists them, with their deletion state.
func (s *Store) FoundedOrganisations(ctx context.Context, userID string) ([]FoundedOrganisation, error) {
	rows, err := s.db.Query(ctx,
		`SELECT id::text, name, slug, deletion_scheduled_at, restorable
		   FROM registry.founded_organisations($1::uuid)`, userID)
	if err != nil {
		return nil, fmt.Errorf("founded organisations: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[FoundedOrganisation])
}

// DeleteOrganisation schedules a founded organisation's deletion.
func (s *Store) DeleteOrganisation(ctx context.Context, userID, tenantID string) (time.Time, error) {
	var due time.Time
	err := s.db.QueryRow(ctx,
		`SELECT registry.schedule_organisation_deletion($1::uuid, $2::uuid)`, userID, tenantID).Scan(&due)
	return due, leaveRefusal(err)
}

// RestoreOrganisation takes back a deletion the founder scheduled.
func (s *Store) RestoreOrganisation(ctx context.Context, userID, tenantID string) error {
	_, err := s.db.Exec(ctx,
		`SELECT registry.cancel_organisation_deletion($1::uuid, $2::uuid)`, userID, tenantID)
	return leaveRefusal(err)
}

// DeleteAccount schedules this person's own account for deletion and ends
// every session they hold; signing in again within thirty days cancels it.
func (s *Store) DeleteAccount(ctx context.Context, userID string) (time.Time, error) {
	var due time.Time
	err := s.db.QueryRow(ctx, `SELECT registry.schedule_account_deletion($1::uuid)`, userID).Scan(&due)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "55000" {
		return due, &SoleAdminError{Organisations: pgErr.Hint}
	}
	return due, leaveRefusal(err)
}

func leaveRefusal(err error) error {
	var pgErr *pgconn.PgError
	switch {
	case err == nil:
		return nil
	case errors.As(err, &pgErr) && pgErr.Code == "42501":
		return ErrNotFounder
	case errors.As(err, &pgErr) && pgErr.Code == "55000":
		return ErrAlreadyScheduled
	case errors.As(err, &pgErr) && pgErr.Code == "22P02": // not a uuid
		return ErrNotFounder
	}
	return err
}
