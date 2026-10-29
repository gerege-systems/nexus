/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Package is one package app as the runner last left it (docs/PACKAGES.md).
type Package struct {
	AppID           string    `json:"app_id"`
	Slug            string    `json:"slug"`
	Wanted          bool      `json:"wanted"`
	DesiredVersion  string    `json:"desired_version"`
	ApprovedVersion string    `json:"approved_version"`
	RunningVersion  string    `json:"running_version"`
	Status          string    `json:"status"`
	FailedVersion   string    `json:"failed_version"`
	LastError       string    `json:"last_error"`
	UpdatedAt       time.Time `json:"updated_at"`
}

func (s *Service) handleListPackages(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(operator.Scoped(r.Context()), `
		SELECT app_id, slug, wanted, desired_version, approved_version, running_version,
		       status, failed_version, last_error, updated_at
		  FROM operator.packages ORDER BY app_id`)
	if err != nil {
		operator.Fail(w, err, "could not read the packages")
		return
	}
	packages, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Package])
	if err != nil {
		operator.Fail(w, err, "could not read the packages")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"packages": packages})
}

var errNothingToDo = errors.New("nothing to do")

// handleApprovePackage lets a HELD major update go ahead: the version waiting
// becomes the approved one, and the runner deploys it on its next pass.
func (s *Service) handleApprovePackage(w http.ResponseWriter, r *http.Request) {
	s.decidePackage(w, r, "package.approve",
		`UPDATE operator.packages SET approved_version = desired_version WHERE app_id = $1 AND status = 'HELD'`)
}

// handleRetryPackage forgets that a version failed, so the runner tries it again.
func (s *Service) handleRetryPackage(w http.ResponseWriter, r *http.Request) {
	s.decidePackage(w, r, "package.retry",
		`UPDATE operator.packages SET failed_version = '' WHERE app_id = $1 AND failed_version <> ''`)
}

func (s *Service) decidePackage(w http.ResponseWriter, r *http.Request, action, update string) {
	sess, _ := operator.SessionFrom(r.Context())
	var body operator.Reasoned
	if !operator.Decode(w, r, &body) {
		return
	}
	if len(body.Reason) > 500 {
		httpx.Error(w, http.StatusBadRequest, "reason must be 500 characters or less")
		return
	}
	appID := chi.URLParam(r, "appID")
	err := s.op.Attempt(r.Context(), sess, operator.Change{
		Action: action, TargetType: "package", TargetID: appID, Reason: body.Reason,
	}, func(ctx context.Context) error {
		tag, err := s.db.Exec(operator.Scoped(ctx), update, appID)
		if err == nil && tag.RowsAffected() == 0 {
			return errNothingToDo
		}
		return err
	})
	if errors.Is(err, errNothingToDo) {
		httpx.Error(w, http.StatusConflict, "this package is not waiting for that")
		return
	}
	if err != nil {
		operator.Fail(w, err, "could not record the decision")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "recorded"})
}
