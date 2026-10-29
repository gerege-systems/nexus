/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package rpapplications is the console's review of developers' applications
// to become an eID CA relying party (migration 00168). Developers file them
// from /dev/ca (internal/person/rpapplication.go); an operator approves or
// rejects each one here, with a note the developer sees.
//
// It stands on internal/operator/operator, which decides who is asking and
// records what they did; nothing in this plane stands on this package.
package rpapplications

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Service is this screen.
type Service struct {
	op *operator.Console
	db *pgxpool.Pool
}

// New builds it. It performs no I/O.
func New(op *operator.Console, db *pgxpool.Pool) *Service { return &Service{op: op, db: db} }

// Application is one application, as the reviewer sees it.
type Application struct {
	ID              string     `json:"id"`
	CAApplicationID string     `json:"ca_application_id"`
	UserID          string     `json:"user_id"`
	UserEmail       string     `json:"user_email"`
	OrgName         string     `json:"org_name"`
	OrgRegister     string     `json:"org_register"`
	ContactName     string     `json:"contact_name"`
	ContactEmail    string     `json:"contact_email"`
	ContactPhone    string     `json:"contact_phone"`
	Website         string     `json:"website"`
	Purpose         string     `json:"purpose"`
	CallbackHosts   string     `json:"callback_hosts"`
	CertSubject     string     `json:"cert_subject"`
	Note            string     `json:"note"`
	Status          string     `json:"status"`
	ReviewNote      string     `json:"review_note"`
	ReviewedBy      *string    `json:"reviewed_by"`
	ReviewedAt      *time.Time `json:"reviewed_at"`
	CreatedAt       time.Time  `json:"created_at"`
}

// List returns the applications, newest first, optionally of one status.
func (s *Service) List(ctx context.Context, status string) ([]Application, error) {
	switch status {
	case "", "PENDING", "APPROVED", "REJECTED":
	default:
		return nil, operator.Invalid("%q is not a status", status)
	}
	rows, err := s.db.Query(operator.Scoped(ctx), `
		SELECT a.id::text, a.application_no, a.user_id::text, COALESCE(u.email, ''),
		       a.org_name, a.org_register, a.contact_name, a.contact_email, a.contact_phone,
		       a.website, a.purpose, a.callback_hosts, a.cert_subject, a.note, a.status,
		       a.review_note, a.reviewed_by::text, a.reviewed_at, a.created_at
		  FROM registry.rp_applications a
		  LEFT JOIN registry.users u ON u.id = a.user_id
		 WHERE $1 = '' OR a.status = $1
		 ORDER BY a.created_at DESC, a.id
		 LIMIT 500`, status)
	if err != nil {
		return nil, fmt.Errorf("control plane: list rp applications: %w", err)
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Application])
	if err != nil {
		return nil, fmt.Errorf("control plane: read an rp application: %w", err)
	}
	return list, nil
}

// Decide approves or rejects a pending application. A decided one is not
// decided again: the developer has already been told.
func (s *Service) Decide(ctx context.Context, sess operator.Session, id, decision, note string) error {
	if decision != "APPROVED" && decision != "REJECTED" {
		return operator.Invalid("decision must be APPROVED or REJECTED")
	}
	note = strings.TrimSpace(note)
	if utf8.RuneCountInString(note) > 2000 {
		return operator.Invalid("the note is longer than 2000 characters")
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "rp_application.decide",
		TargetType: "rp_application",
		TargetID:   id,
		Reason:     note,
		After:      map[string]any{"status": decision, "review_note": note},
	}, func(ctx context.Context, tx pgx.Tx) error {
		var status string
		err := tx.QueryRow(ctx,
			`SELECT status FROM registry.rp_applications WHERE id = $1::uuid FOR UPDATE`, id).Scan(&status)
		if errors.Is(err, pgx.ErrNoRows) || operator.IsInvalidUUID(err) {
			return operator.NotFound("no such application")
		}
		if err != nil {
			return err
		}
		if status != "PENDING" {
			return operator.Conflict("the application has already been decided")
		}
		_, err = tx.Exec(ctx, `
			UPDATE registry.rp_applications
			   SET status = $2, review_note = $3, reviewed_by = $4::uuid, reviewed_at = NOW(), updated_at = NOW()
			 WHERE id = $1::uuid`, id, decision, note, sess.ID)
		return err
	})
}

func (s *Service) handleList(w http.ResponseWriter, r *http.Request) {
	list, err := s.List(r.Context(), r.URL.Query().Get("status"))
	if err != nil {
		operator.Fail(w, err, "could not read the rp applications")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"applications": list})
}

func (s *Service) handleDecide(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		Decision string `json:"decision"`
		Note     string `json:"note"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.Decide(r.Context(), sess, chi.URLParam(r, "id"), body.Decision, body.Note); err != nil {
		operator.Fail(w, err, "could not decide the rp application")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": body.Decision})
}

// Routes are this screen's. Reading the queue is the organisation list's
// capability; deciding admits a party to the platform, which is what opening
// an organisation already allows.
func (s *Service) Routes(r chi.Router) {
	r.With(s.op.RequireCapability(operator.CapTenantRead)).Get("/rp-applications", s.handleList)
	r.With(s.op.RequireCapability(operator.CapTenantCreate)).Post("/rp-applications/{id}/decision", s.handleDecide)
}
