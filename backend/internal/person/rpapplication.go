/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A developer's application to become an eID CA relying party (migration
 * 00168). The developer files it and reads their own; an operator decides it
 * in the console (internal/operator/rpapplications).
 */

package person

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
)

// MaxPendingRPApplications is how many undecided applications one person may
// have at once: enough for a developer with several products, not a queue
// somebody can flood.
const MaxPendingRPApplications = 10

// ErrTooManyRPApplications is MaxPendingRPApplications reached.
var ErrTooManyRPApplications = errors.New("too many applications are waiting for review")

// RPApplication is one application, as its author sees it.
type RPApplication struct {
	ID              string     `json:"id"`
	CAApplicationID string     `json:"ca_application_id"`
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
	ReviewedAt      *time.Time `json:"reviewed_at"`
	CreatedAt       time.Time  `json:"created_at"`
}

// RPApplicationInput is what the form sends.
type RPApplicationInput struct {
	OrgName       string `json:"org_name"`
	OrgRegister   string `json:"org_register"`
	ContactName   string `json:"contact_name"`
	ContactEmail  string `json:"contact_email"`
	ContactPhone  string `json:"contact_phone"`
	Website       string `json:"website"`
	Purpose       string `json:"purpose"`
	CallbackHosts string `json:"callback_hosts"`
	CertSubject   string `json:"cert_subject"`
	Note          string `json:"note"`
}

// Validate trims every field and reports the first thing wrong, in words the
// form can show. The lengths are the columns' (00168).
func (in *RPApplicationInput) Validate() error {
	fields := []struct {
		value    *string
		name     string
		max      int
		required bool
	}{
		{&in.OrgName, "org_name", 255, true},
		{&in.OrgRegister, "org_register", 64, true},
		{&in.ContactName, "contact_name", 255, true},
		{&in.ContactEmail, "contact_email", 320, true},
		{&in.ContactPhone, "contact_phone", 32, false},
		{&in.Website, "website", 2048, false},
		{&in.Purpose, "purpose", 16, true},
		{&in.CallbackHosts, "callback_hosts", 2000, false},
		{&in.CertSubject, "cert_subject", 500, false},
		{&in.Note, "note", 2000, false},
	}
	for _, f := range fields {
		*f.value = strings.TrimSpace(*f.value)
		if f.required && *f.value == "" {
			return fmt.Errorf("%s is required", f.name)
		}
		if utf8.RuneCountInString(*f.value) > f.max {
			return fmt.Errorf("%s is longer than %d characters", f.name, f.max)
		}
	}
	if addr, err := mail.ParseAddress(in.ContactEmail); err != nil || addr.Address != in.ContactEmail {
		return errors.New("contact_email is not an e-mail address")
	}
	switch in.Purpose {
	case "AUTH", "SIGN", "AUTH,SIGN":
	default:
		return errors.New("purpose must be AUTH, SIGN or AUTH,SIGN")
	}
	return nil
}

const rpApplicationColumns = `id::text, application_no, org_name, org_register, contact_name, contact_email,
	contact_phone, website, purpose, callback_hosts, cert_subject, note, status, review_note,
	reviewed_at, created_at`

func scanRPApplication(row interface{ Scan(...any) error }) (RPApplication, error) {
	var a RPApplication
	err := row.Scan(&a.ID, &a.CAApplicationID, &a.OrgName, &a.OrgRegister, &a.ContactName,
		&a.ContactEmail, &a.ContactPhone, &a.Website, &a.Purpose, &a.CallbackHosts,
		&a.CertSubject, &a.Note, &a.Status, &a.ReviewNote, &a.ReviewedAt, &a.CreatedAt)
	return a, err
}

// RPApplications is the person's own, newest first. The WHERE is the primary
// control; person_isolation is the one underneath it.
func (s *Store) RPApplications(ctx context.Context, userID string) ([]RPApplication, error) {
	rows, err := s.db.Query(ctx, `SELECT `+rpApplicationColumns+`
		  FROM registry.rp_applications
		 WHERE user_id = $1::uuid
		 ORDER BY created_at DESC, id
		 LIMIT 200`, userID)
	if err != nil {
		return nil, fmt.Errorf("list rp applications: %w", err)
	}
	defer rows.Close()
	list := []RPApplication{}
	for rows.Next() {
		a, err := scanRPApplication(rows)
		if err != nil {
			return nil, fmt.Errorf("read an rp application: %w", err)
		}
		list = append(list, a)
	}
	return list, rows.Err()
}

// ApplyRP files an application. The input must have been validated.
func (s *Store) ApplyRP(ctx context.Context, userID string, in RPApplicationInput) (RPApplication, error) {
	// ponytail: count-then-insert can let two simultaneous submits pass the cap
	// by one; an advisory lock per user if that ever matters.
	var pending int
	if err := s.db.QueryRow(ctx,
		`SELECT count(*) FROM registry.rp_applications WHERE user_id = $1::uuid AND status = 'PENDING'`,
		userID).Scan(&pending); err != nil {
		return RPApplication{}, fmt.Errorf("count pending rp applications: %w", err)
	}
	if pending >= MaxPendingRPApplications {
		return RPApplication{}, ErrTooManyRPApplications
	}
	a, err := scanRPApplication(s.db.QueryRow(ctx, `
		INSERT INTO registry.rp_applications
		    (user_id, org_name, org_register, contact_name, contact_email, contact_phone,
		     website, purpose, callback_hosts, cert_subject, note)
		VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		RETURNING `+rpApplicationColumns,
		userID, in.OrgName, in.OrgRegister, in.ContactName, in.ContactEmail, in.ContactPhone,
		in.Website, in.Purpose, in.CallbackHosts, in.CertSubject, in.Note))
	if err != nil {
		return RPApplication{}, fmt.Errorf("file an rp application: %w", err)
	}
	return a, nil
}

// HandleRPApplications is GET /api/v1/me/rp-applications.
func (s *Store) HandleRPApplications(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	list, err := s.RPApplications(r.Context(), userID)
	if err != nil {
		slog.Error("person: could not list rp applications", "error", err, "user_id", userID)
		httpx.Error(w, http.StatusInternalServerError, "failed to list applications")
		return
	}
	httpx.JSON(w, http.StatusOK, list)
}

// HandleApplyRP is POST /api/v1/me/rp-applications.
func (s *Store) HandleApplyRP(w http.ResponseWriter, r *http.Request) {
	userID, ok := notifyCaller(w, r)
	if !ok {
		return
	}
	var in RPApplicationInput
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<15)).Decode(&in); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	if err := in.Validate(); err != nil {
		httpx.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	a, err := s.ApplyRP(r.Context(), userID, in)
	if errors.Is(err, ErrTooManyRPApplications) {
		httpx.Error(w, http.StatusTooManyRequests, err.Error())
		return
	}
	if err != nil {
		slog.Error("person: could not file an rp application", "error", err, "user_id", userID)
		httpx.Error(w, http.StatusInternalServerError, "failed to file the application")
		return
	}
	httpx.JSON(w, http.StatusCreated, a)
}
