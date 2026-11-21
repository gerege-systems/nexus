/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A representative opening their own organisation.
 *
 * e-ID already answers the question an operator would otherwise check by hand —
 * may this citizen act for that legal entity — and the organisation-signing
 * rail relies on the same answer. So a person whose representation e-ID
 * confirms opens the organisation themselves and becomes its first
 * administrator. The proof is checked here, on every call, from e-ID and never
 * from the request: the client only names which of its representations it
 * means. The writing is registry.found_organisation (migration 00154).
 */

package person

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Representation is one organisation e-ID says the person may act for.
type Representation struct {
	Register  string `json:"register"`
	Name      string `json:"name"`
	Role      string `json:"role"`
	RoleLabel string `json:"role_label,omitempty"`
	RightType string `json:"right_type"`
	// Source is where e-ID has the right from: REGISTRY (the state register,
	// Role is a code) or MANUAL (entered by hand, Role is free text).
	Source    string     `json:"source"`
	ValidFrom *time.Time `json:"valid_from,omitempty"`
	ValidTo   *time.Time `json:"valid_to,omitempty"`
	// Registered says the organisation is already open here; WorkspaceID is
	// set only when this person is a member of it.
	Registered  bool   `json:"registered"`
	WorkspaceID string `json:"workspace_id,omitempty"`
	// CanFound is the one this screen acts on: the registered director (role
	// "ceo" from the state register) with an administrator's right that holds
	// today, for an organisation not yet open here. The founder becomes the
	// organisation's root (migration 00194), so a manager, a hand-entered role
	// or any other officer may sign but may not open it.
	CanFound bool `json:"can_found"`
}

// Representations asks e-ID which organisations a citizen (by person ETSI
// identifier) may act for. Handed in by pkg/host: the client lives in the
// workspace plane, which this package does not import.
type Representations func(ctx context.Context, personEtsi string) ([]Representation, error)

// WithRepresentations wires the e-ID lookup. Without it the feature answers
// ErrNoEID, which is what an unconfigured deployment is.
func (s *Store) WithRepresentations(fn Representations) { s.reps = fn }

var (
	// ErrNoEID is a person who never signed in with e-ID, or a deployment
	// with no e-ID: either way there is nobody to ask.
	ErrNoEID = errors.New("sign in with e-ID to register an organisation")
	// ErrNotRepresentative is a register e-ID does not list for this person as
	// its registered director (ceo) with an administrator's right that holds
	// today.
	ErrNotRepresentative = errors.New("e-ID does not list you as the registered director (CEO) of this organisation")
	// ErrRegisterTaken is an organisation already opened on this platform.
	ErrRegisterTaken = errors.New("this organisation is already registered; ask its administrator to add you")
	// ErrSlugTaken is an address another workspace has.
	ErrSlugTaken = errors.New("that address is taken")
	// ErrBadSlug is an address that is not lowercase letters, digits and dashes.
	ErrBadSlug = errors.New("the address must be 3-64 lowercase letters, digits or dashes")
)

// The console's rule (internal/console/tenants), repeated: the planes do not
// import each other.
var slugPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$`)

// reservedSlug are the words after /org/ that name a screen rather than an organisation
// (frontends/classic/src/shared/org-path.ts ORG_SECTIONS): an organisation's address is /org/<slug>/….
var reservedSlug = map[string]bool{"dashboard": true, "settings": true, "reports": true, "messages": true, "services": true}

// MyRepresentations lists what e-ID says this person may act for.
func (s *Store) MyRepresentations(ctx context.Context, userID string) ([]Representation, error) {
	etsi, err := s.personEtsi(ctx, userID)
	if err != nil {
		return nil, err
	}
	reps, err := s.reps(ctx, etsi)
	if err != nil {
		return nil, fmt.Errorf("ask e-ID for representations: %w", err)
	}
	registers := make([]string, len(reps))
	for i := range reps {
		registers[i] = bareRegister(reps[i].Register)
	}
	// Kept, so an organisation's «Төлөөлж гарын үсэг зурах эрхтэй» can say who e-ID names for it
	// (migration 00205). A miss leaves the list as it was, not this answer wrong.
	if err := s.recordRepresentations(ctx, reps); err != nil {
		slog.WarnContext(ctx, "person: could not record the representations", "error", err, "user_id", userID)
	}
	rows, err := s.db.Query(ctx,
		`SELECT register, COALESCE(workspace_id::text, '') FROM registry.registered_organisations($1::uuid, $2)`,
		userID, registers)
	if err != nil {
		return nil, fmt.Errorf("look up registered organisations: %w", err)
	}
	open := map[string]string{}
	for rows.Next() {
		var register, workspaceID string
		if err := rows.Scan(&register, &workspaceID); err != nil {
			rows.Close()
			return nil, err
		}
		open[register] = workspaceID
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}

	now := time.Now()
	for i := range reps {
		workspaceID, registered := open[registers[i]]
		reps[i].Registered, reps[i].WorkspaceID = registered, workspaceID
		reps[i].CanFound = !registered && canFound(reps[i], now)
	}
	return reps, nil
}

// Found opens the organisation e-ID lists under register and makes the person
// its administrator. slug is its address; empty is the registration number,
// which is what the form fills it with.
// It returns the new workspace's id and name.
func (s *Store) Found(ctx context.Context, userID, register, slug string) (id, name string, err error) {
	register = strings.TrimSpace(register)
	if slug = strings.ToLower(strings.TrimSpace(slug)); slug == "" {
		slug = strings.ToLower(bareRegister(register))
	}
	if !slugPattern.MatchString(slug) || reservedSlug[slug] {
		return "", "", ErrBadSlug
	}
	reps, err := s.MyRepresentations(ctx, userID)
	if err != nil {
		return "", "", err
	}
	var rep *Representation
	for i := range reps {
		if sameRegister(reps[i].Register, register) && canFound(reps[i], time.Now()) {
			rep = &reps[i]
			break
		}
	}
	if rep == nil {
		return "", "", ErrNotRepresentative
	}
	if rep.Registered {
		return "", "", ErrRegisterTaken
	}
	register = bareRegister(register)

	err = s.db.QueryRow(ctx,
		`SELECT registry.found_organisation($1::uuid, $2, $3, $4)::text`,
		userID, slug, rep.Name, register).Scan(&id)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == sqlstateUniqueViolation {
		if pgErr.Hint == "slug" {
			return "", "", ErrSlugTaken
		}
		return "", "", ErrRegisterTaken
	}
	if err != nil {
		return "", "", fmt.Errorf("found %s: %w", register, err)
	}
	// The audit row is the function's (00155): this session is bound to the
	// person's home, and the row belongs to the new organisation.
	// e-ID just named the founder the director: their name, register and phone
	// fill the organisation's director details (migration 00205), editable later.
	// A miss costs a form field, not the organisation.
	if _, err := s.db.Exec(ctx, `SELECT registry.set_director_from_eid($1::uuid, $2)`, id, positionOf(*rep)); err != nil {
		slog.WarnContext(ctx, "person: could not fill the director from e-ID", "error", err, "tenant_id", id)
	}
	return id, rep.Name, nil
}

// positionOf is the title the register gives the director, in words when e-ID has them.
func positionOf(rep Representation) string {
	if label := strings.TrimSpace(rep.RoleLabel); label != "" {
		return label
	}
	return "Гүйцэтгэх захирал"
}

// recordRepresentations keeps what e-ID just said this person represents (registry.record_my_representations).
func (s *Store) recordRepresentations(ctx context.Context, reps []Representation) error {
	type row struct {
		Register  string     `json:"register"`
		Role      string     `json:"role"`
		RoleLabel string     `json:"role_label"`
		RightType string     `json:"right_type"`
		Source    string     `json:"source"`
		ValidFrom *time.Time `json:"valid_from,omitempty"`
		ValidTo   *time.Time `json:"valid_to,omitempty"`
	}
	rows := make([]row, 0, len(reps))
	for _, r := range reps {
		rows = append(rows, row{bareRegister(r.Register), strings.TrimSpace(r.Role), r.RoleLabel, r.RightType, r.Source, r.ValidFrom, r.ValidTo})
	}
	raw, err := json.Marshal(rows)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `SELECT registry.record_my_representations($1::jsonb)`, string(raw))
	return err
}

// ErrNoRegister is an organisation without a register, which e-ID cannot be asked about.
var ErrNoRegister = errors.New("the organisation has no registration number for e-ID to answer about")

// RepresentativesFromEID is «e-ID-ээс шинэчлэх»: it asks e-ID again what the caller represents (and
// so refreshes their part of the organisation's signatories), and when the state register names them
// this organisation's director — the founding test, canFound — fills the director's details from
// their e-ID. It says whether it did.
func (s *Store) RepresentativesFromEID(ctx context.Context, userID, tenantID string) (director bool, err error) {
	var register string
	if err := s.db.QueryRow(ctx,
		`SELECT registration_number FROM workspace.tenant_profiles WHERE tenant_id = $1::uuid`, tenantID).Scan(&register); err != nil {
		return false, fmt.Errorf("read the register: %w", err)
	}
	if strings.TrimSpace(register) == "" {
		return false, ErrNoRegister
	}
	reps, err := s.MyRepresentations(ctx, userID)
	if err != nil {
		return false, err
	}
	for _, rep := range reps {
		if sameRegister(rep.Register, register) && canFound(rep, time.Now()) {
			_, err := s.db.Exec(ctx, `SELECT registry.set_director_from_eid($1::uuid, $2)`, tenantID, positionOf(rep))
			return err == nil, err
		}
	}
	return false, nil
}

func (s *Store) personEtsi(ctx context.Context, userID string) (string, error) {
	if s.reps == nil {
		return "", ErrNoEID
	}
	var etsi string
	err := s.db.QueryRow(ctx,
		`SELECT COALESCE(person_etsi, '') FROM registry.own_eid_identity($1::uuid)`, userID).Scan(&etsi)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && etsi == "") {
		return "", ErrNoEID
	}
	return etsi, err
}

func canFound(rep Representation, now time.Time) bool {
	// A MANUAL row's role is free text anyone could have typed "ceo" into;
	// only the register's code counts.
	if !strings.EqualFold(rep.RightType, "ADMIN") || !strings.EqualFold(strings.TrimSpace(rep.Role), "ceo") ||
		!strings.EqualFold(strings.TrimSpace(rep.Source), "REGISTRY") {
		return false
	}
	return (rep.ValidFrom == nil || !now.Before(*rep.ValidFrom)) && (rep.ValidTo == nil || !now.After(*rep.ValidTo))
}

// bareRegister is "1234567" for "NTRMN-1234567" or "1234567": the form the
// organisation profile stores.
func bareRegister(s string) string {
	s = strings.ToUpper(strings.TrimSpace(s))
	if i := strings.LastIndex(s, "-"); strings.HasPrefix(s, "NTR") && i >= 0 {
		return s[i+1:]
	}
	return s
}

// sameRegister compares "1234567" and "NTRMN-1234567" as the same register.
func sameRegister(a, b string) bool {
	return a != "" && bareRegister(a) == bareRegister(b)
}
