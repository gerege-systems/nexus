/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	operatorpeople "github.com/gerege-systems/nexus/backend/internal/console/people"
	"github.com/gerege-systems/nexus/backend/internal/platform/geregecore"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
)

// Where a new organisation's details come from, and who its first
// administrator is.
//
// Both used to be typed. A name typed from a form is a name that is nearly
// right — a missing ХХК, a different transliteration — and an administrator
// typed as an e-mail address is an invitation sent to whatever was typed. The
// register answers the first properly, and the second is chosen from the
// people this platform has already seen prove who they are with e-ID.

// DirectoryOrganisation is what the register says about a registration number.
type DirectoryOrganisation struct {
	CoreID             int64  `json:"core_id"`
	Name               string `json:"name"`
	LegalName          string `json:"legal_name"`
	RegistrationNumber string `json:"registration_number"`
	SuggestedSlug      string `json:"suggested_slug"`
	Email              string `json:"email"`
	Phone              string `json:"phone"`
	Address            string `json:"address"`
}

// FindOrganisation asks the Gerege Core directory.
func (s *Service) FindOrganisation(ctx context.Context, regNo string) (DirectoryOrganisation, error) {
	org, err := s.core.FindOrganisation(ctx, strings.TrimSpace(regNo))
	if err != nil {
		return DirectoryOrganisation{}, err
	}
	name := org.Name
	if name == "" {
		name = org.ShortName
	}
	return DirectoryOrganisation{
		CoreID: org.ID, Name: name, LegalName: org.Name,
		RegistrationNumber: org.RegNo,
		// The register's own number is the slug worth suggesting: it is unique,
		// it is stable, and it is what every other system on this platform
		// already calls this organisation.
		SuggestedSlug: org.RegNo,
		Email:         org.Email, Phone: org.PhoneNo, Address: org.AddressDetail,
	}, nil
}

// DirectoryPerson is what the register says about a person's registration
// number. It is not an account on this platform and may never become one: the
// operator screen uses it to fill in a name and an address that are spelled
// the way the register spells them.
type DirectoryPerson struct {
	CoreID             int64  `json:"core_id"`
	Name               string `json:"name"`
	Email              string `json:"email"`
	Phone              string `json:"phone"`
	RegistrationNumber string `json:"registration_number"`
}

// FindPerson asks the Gerege Core directory about one registration number.
func (s *Service) FindPerson(ctx context.Context, regNo string) (DirectoryPerson, error) {
	// The country code is required by the endpoint and would otherwise come
	// back as a complaint about a field the caller never saw.
	person, err := s.core.FindPerson(ctx, strings.TrimSpace(regNo), "MN")
	if err != nil {
		return DirectoryPerson{}, err
	}
	return DirectoryPerson{
		CoreID: person.ID, Name: person.FullName(), Email: person.Email,
		Phone: person.PhoneNo, RegistrationNumber: person.RegNo,
	}, nil
}

// VerifiedPerson is somebody who has signed in with e-ID on this deployment.
type VerifiedPerson struct {
	UserID    string    `json:"user_id"`
	Name      string    `json:"name"`
	Email     string    `json:"email"`
	RegNumber string    `json:"reg_number"`
	LinkedAt  time.Time `json:"linked_at"`
	LastSeen  time.Time `json:"last_seen_at"`
	// Organisations is how many they already belong to. An operator choosing
	// an administrator wants to know they are picking a person who is already
	// somewhere rather than a stranger with the same name.
	Organisations int `json:"organisations"`
}

// VerifiedPeople lists them, most recently seen first.
//
// Only people with an e-ID identity: the point of choosing rather than typing
// is that the platform has watched this person prove who they are.
//
// The registration number is shown masked, as the people screen shows it: an
// operator picking an administrator needs to tell two namesakes apart, not to
// read every verified citizen's register number. For the same reason the
// search matches it whole — somebody who knows a number may type it, but a
// fragment does not page through the register two characters at a time.
func (s *Service) VerifiedPeople(ctx context.Context, search string) ([]VerifiedPerson, error) {
	search = strings.TrimSpace(search)
	rows, err := s.db.Query(operator.Scoped(ctx), `
		SELECT u.id::text, u.name, u.email, COALESCE(e.reg_number, ''),
		       e.linked_at, e.last_seen_at,
		       (SELECT count(*) FROM workspace.memberships m JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation' WHERE m.user_id = u.id)
		  FROM registry.user_eid_identities e
		  JOIN registry.users u ON u.id = e.user_id
		 WHERE $1 = '' OR u.name ILIKE '%' || $1 || '%'
		    OR u.email ILIKE '%' || $1 || '%'
		    OR e.reg_number = $1
		 ORDER BY e.last_seen_at DESC
		 LIMIT 50`, search)
	if err != nil {
		return nil, fmt.Errorf("control plane: list the verified people: %w", err)
	}
	defer rows.Close()

	people := make([]VerifiedPerson, 0, 16)
	for rows.Next() {
		var person VerifiedPerson
		if err := rows.Scan(&person.UserID, &person.Name, &person.Email, &person.RegNumber,
			&person.LinkedAt, &person.LastSeen, &person.Organisations); err != nil {
			return nil, fmt.Errorf("control plane: read a verified person: %w", err)
		}
		person.RegNumber = operatorpeople.MaskNationalID(person.RegNumber)
		people = append(people, person)
	}
	return people, rows.Err()
}

func (s *Service) handleFindOrganisation(w http.ResponseWriter, r *http.Request) {
	org, err := s.FindOrganisation(r.Context(), r.URL.Query().Get("reg_no"))
	if err != nil {
		// The directory's three answers are kept apart, because the operator
		// does something different about each: a misspelled number is retyped,
		// a missing token is configured, and a directory that cannot be
		// reached is waited for.
		switch {
		case errors.Is(err, geregecore.ErrNotFound):
			httpx.Error(w, http.StatusNotFound, "the Gerege Core directory has no organisation with that number")
		default:
			directoryFailure(w, err, "look up an organisation")
		}
		return
	}
	httpx.JSON(w, http.StatusOK, org)
}

func (s *Service) handleFindPerson(w http.ResponseWriter, r *http.Request) {
	person, err := s.FindPerson(r.Context(), r.URL.Query().Get("reg_no"))
	if err != nil {
		switch {
		case errors.Is(err, geregecore.ErrNotFound):
			httpx.Error(w, http.StatusNotFound, "the Gerege Core directory has no person with that number")
		default:
			directoryFailure(w, err, "look up a person")
		}
		return
	}
	httpx.JSON(w, http.StatusOK, person)
}

func (s *Service) handleVerifiedPeople(w http.ResponseWriter, r *http.Request) {
	people, err := s.VerifiedPeople(r.Context(), r.URL.Query().Get("q"))
	if err != nil {
		operator.Fail(w, err, "could not read the verified people", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"people": people, "directory": s.core.Configured()})
}

// verifiedPerson reads one chosen administrator, and refuses an account that
// has never proved who it is.
func (s *Service) verifiedPerson(ctx context.Context, userID string) (VerifiedPerson, error) {
	var person VerifiedPerson
	err := s.db.QueryRow(operator.Scoped(ctx), `
		SELECT u.id::text, u.name, u.email
		  FROM registry.user_eid_identities e
		  JOIN registry.users u ON u.id = e.user_id
		 WHERE u.id = $1::uuid`, userID).
		Scan(&person.UserID, &person.Name, &person.Email)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return VerifiedPerson{}, ErrPersonNotVerified
	case err != nil:
		if operator.IsInvalidUUID(err) {
			return VerifiedPerson{}, ErrNotAPerson
		}
		return VerifiedPerson{}, fmt.Errorf("control plane: read the chosen administrator: %w", err)
	}
	return person, nil
}

var (
	// ErrAlreadyMember is adding somebody who is already there.
	ErrAlreadyMember = errors.New("that person is already in this organisation")
	// ErrUnknownRole is a role code this organisation has no active role for.
	ErrUnknownRole = errors.New("that role does not exist in this organisation")
	// ErrPersonNotVerified is choosing somebody who never proved who they are
	// with e-ID here; ErrNotAPerson is an id that is not an account at all.
	ErrPersonNotVerified = errors.New("that person has not signed in with e-ID on this deployment")
	ErrNotAPerson        = errors.New("that is not a person on this deployment")
)

// AddMember puts somebody into an organisation, with the roles the operator
// chose on top of the one every membership gets.
//
// Migration 00008's trigger gives every new membership the `user` role — read
// access and self-service — and that stays the database's answer: roleCodes
// only adds to it, never replaces it. An empty list is the smallest thing the
// console can do, exactly as before.
//
// The roles are the organisation's own, looked up by code inside it, so an
// operator can only hand out what the organisation has defined. Granting
// `admin` here is no new power: opening an organisation already names its
// first administrator from this console. The change is audited with the roles
// it granted, and the organisation's own access screen can take them back.
func (s *Service) AddMember(ctx context.Context, sess operator.Session, tenantID, userID, reason string, roleCodes []string) error {
	roleCodes = uniqueCodes(roleCodes)
	if slices.Contains(roleCodes, "root") {
		return ErrRootRole
	}
	person, err := s.verifiedPerson(ctx, userID)
	if err != nil {
		return err
	}

	// The console shows a limit on one screen; it must not be the way past it
	// on another. Soft enforcement warns rather than refuses, exactly as it
	// does everywhere else — the mode is the platform's decision, not this
	// screen's.
	quota, err := s.GetQuota(ctx, tenantID)
	if err != nil {
		return err
	}
	if quota.MaxUsers != nil && quota.Enforcement == EnforcementHard && quota.Users >= *quota.MaxUsers {
		return operator.Conflict(fmt.Sprintf("this organisation is at its limit of %d people", *quota.MaxUsers))
	}

	return s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.member.add",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     reason,
		After:      map[string]any{"user_id": userID, "email": person.Email, "roles": roleCodes},
	}, func(ctx context.Context, tx pgx.Tx) error {
		var membershipID string
		err := tx.QueryRow(ctx,
			`INSERT INTO workspace.memberships (tenant_id, user_id) VALUES ($1::uuid, $2::uuid)
			 ON CONFLICT (tenant_id, user_id) DO NOTHING RETURNING id::text`,
			tenantID, userID).Scan(&membershipID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrAlreadyMember
		}
		if err != nil {
			if operator.IsInvalidUUID(err) {
				return operator.ErrTenantNotFound
			}
			return fmt.Errorf("add the person to the organisation: %w", err)
		}
		if len(roleCodes) == 0 {
			return nil
		}
		// Only active roles of this organisation. A code that matches none
		// refuses the whole change, rather than adding the person with less
		// than the operator asked for and saying nothing.
		tag, err := tx.Exec(ctx,
			`INSERT INTO workspace.membership_roles (membership_id, role_id)
			 SELECT $1::uuid, r.id FROM workspace.roles r
			  WHERE r.tenant_id = $2::uuid AND r.active AND r.code = ANY($3::text[])
			 ON CONFLICT DO NOTHING`,
			membershipID, tenantID, roleCodes)
		if err != nil {
			return fmt.Errorf("grant the chosen roles: %w", err)
		}
		if int(tag.RowsAffected()) < len(roleCodes) {
			// ON CONFLICT is the `user` role the trigger already gave; count it
			// as granted before deciding a code was unknown.
			var granted int
			if err := tx.QueryRow(ctx,
				`SELECT count(*) FROM workspace.membership_roles mr
				   JOIN workspace.roles r ON r.id = mr.role_id
				  WHERE mr.membership_id = $1::uuid AND r.code = ANY($2::text[])`,
				membershipID, roleCodes).Scan(&granted); err != nil {
				return fmt.Errorf("check the granted roles: %w", err)
			}
			if granted < len(roleCodes) {
				return ErrUnknownRole
			}
		}
		return nil
	})
}

// uniqueCodes trims, drops empties and repeats, and keeps the order given.
func uniqueCodes(codes []string) []string {
	out := make([]string, 0, len(codes))
	seen := make(map[string]bool, len(codes))
	for _, code := range codes {
		code = strings.TrimSpace(code)
		if code == "" || seen[code] {
			continue
		}
		seen[code] = true
		out = append(out, code)
	}
	return out
}

func (s *Service) handleAddMember(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		UserID string   `json:"user_id"`
		Reason string   `json:"reason"`
		Roles  []string `json:"roles"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.AddMember(r.Context(), sess, chi.URLParam(r, "id"), body.UserID, body.Reason, body.Roles); err != nil {
		operator.Fail(w, err, "could not add the person", refusals...)
		return
	}
	s.changed(chi.URLParam(r, "id"))
	httpx.JSON(w, http.StatusCreated, map[string]string{"status": "added"})
}

// directoryFailure answers a Gerege Core lookup that did not reach an answer.
//
// A missing token is configured, so it is said in words; anything else — the
// network, or the directory refusing in its own words — is logged and answered
// with a fixed sentence. The directory's text is a third party's, and relaying
// it unedited is how an upstream message ends up in somebody's browser.
func directoryFailure(w http.ResponseWriter, err error, doing string) {
	if errors.Is(err, geregecore.ErrNotConfigured) {
		httpx.Error(w, http.StatusServiceUnavailable, "the Gerege Core directory is not configured (GEREGE_API_KEY)")
		return
	}
	slog.Error("control plane: could not "+doing+" in the Gerege Core directory", "error", err)
	httpx.Error(w, http.StatusBadGateway, "the Gerege Core directory could not be reached")
}
