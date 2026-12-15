/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Persistence for the PDF e-signature app. Every statement is scoped by
 * tenant_id; there is no query here that can read across tenants.
 */

package signing

import (
	"context"
	"errors"
	"strings"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"

	"github.com/jackc/pgx/v5"
)

type store struct{ db nexus.DB }

// ownsHome is whether tenantID is userID's own home (a personal workspace they own).
func (s *store) ownsHome(ctx context.Context, tenantID, userID string) (bool, error) {
	var own bool
	err := s.db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE id = $1::uuid AND owner_user_id = $2::uuid AND kind = 'personal')`,
		tenantID, userID).Scan(&own)
	return own, err
}

// ─── e-ID identity ────────────────────────────────────────────────────────────

type eidIdentity struct {
	CivilID        string
	RegNumber      string
	PersonEtsi     string
	DocumentNumber string
	GivenName      string
	Surname        string
}

// The read goes through registry.own_eid_identity (00134): civil_id,
// reg_number and document_number are not readable across people on the tenant
// role, and the function answers only for the session's own person.
func (s *store) eidIdentityFor(ctx context.Context, userID string) (*eidIdentity, error) {
	var id eidIdentity
	err := s.db.QueryRow(ctx,
		`SELECT COALESCE(civil_id, ''), COALESCE(reg_number, ''), person_etsi,
		        COALESCE(document_number, ''), COALESCE(given_name, ''), COALESCE(surname, '')
		   FROM registry.own_eid_identity($1::uuid)`, userID).
		Scan(&id.CivilID, &id.RegNumber, &id.PersonEtsi, &id.DocumentNumber, &id.GivenName, &id.Surname)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &id, nil
}

// registrationNumber is the organisation's state register, from its profile
// (00034). Empty when nobody has entered one.
func (s *store) registrationNumber(ctx context.Context, tenantID string) (string, error) {
	var register string
	err := s.db.QueryRow(ctx,
		`SELECT registration_number FROM workspace.tenant_profiles WHERE tenant_id = $1::uuid`, tenantID).
		Scan(&register)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return strings.TrimSpace(register), err
}

// signerStanding is what the organisation knows of the citizen a ceremony
// would ask to sign: whether they are an active member with that e-ID linked,
// their name as e-ID gave it, and whether they uploaded documentID ("" for an
// upload that is not stored). Read on columns the tenant role may see (00134).
type signerStanding struct {
	// Known: the ETSI id is linked to a Nexus account (somebody's, maybe not the caller's).
	Known    bool
	Member   bool
	Name     string
	Uploader bool
}

func (s *store) signerStanding(ctx context.Context, tenantID, documentID, signerEtsi string) (signerStanding, error) {
	var st signerStanding
	err := s.db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM workspace.memberships m
		                 WHERE m.user_id = i.user_id AND m.tenant_id = $2::uuid AND m.active),
		        trim(COALESCE(i.surname, '') || ' ' || COALESCE(i.given_name, '')),
		        EXISTS (SELECT 1 FROM workspace.esign_documents d
		                 WHERE d.id = NULLIF($3, '')::uuid AND d.tenant_id = $2::uuid
		                   AND d.uploaded_by = i.user_id)
		   FROM registry.user_eid_identities i
		  WHERE i.person_etsi = $1`, signerEtsi, tenantID, documentID).
		Scan(&st.Member, &st.Name, &st.Uploader)
	if errors.Is(err, pgx.ErrNoRows) {
		return signerStanding{}, nil
	}
	st.Known = err == nil
	return st, err
}

// ─── helpers ─────────────────────────────────────────────────────────────────

// nullable turns an empty string into a SQL NULL. Storing "" in a nullable
// column defeats every COALESCE and IS NULL check downstream.
func nullable(s string) *string {
	if strings.TrimSpace(s) == "" {
		return nil
	}
	return &s
}

func defaulted(value, fallback string) string {
	if strings.TrimSpace(value) == "" {
		return fallback
	}
	return value
}
