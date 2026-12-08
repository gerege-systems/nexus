/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package people is everybody with an account on this deployment.
//
// The help desk searches: type three characters, act on one person. That is
// the right shape for "somebody rang up" and the wrong one for every question
// about the population — how many accounts are there, how many can actually
// sign in, who is in no organisation at all, who has been linked to a provider
// that is going away. Those are asked of the whole list or not at all.
//
// It is read-only. Everything that changes a person — unlocking them, ending
// their sessions, sending them a way back in — stays in support, where it is
// one action about one person with a reason attached.
package people

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Person is one row of the roster.
type Person struct {
	ID    string `json:"id"`
	Email string `json:"email"`
	Name  string `json:"name"`
	// Verified is whether e-ID has ever vouched for this account.
	Verified bool `json:"verified"`
	// Providers is how many federated providers it is linked to.
	Providers int `json:"providers"`
	// Organisations counts organisation memberships; the personal workspace
	// every account has is not one.
	Organisations int `json:"organisations"`
	Sessions      int `json:"sessions"`
	// LastSeenAt is the newest session this account has, which is as close to
	// "when were they last here" as this schema holds: registry.users records
	// failures and lockouts, not successes.
	LastSeenAt  *time.Time `json:"last_seen_at"`
	LockedUntil *time.Time `json:"locked_until"`
	// Active is the account's own switch; a disabled one cannot sign in
	// however many ways in it has.
	Active    bool      `json:"active"`
	CreatedAt time.Time `json:"created_at"`
}

// Roster is the population, and the four numbers about it worth having above
// the list.
type Roster struct {
	People []Person `json:"people"`
	Total  int      `json:"total"`
	// NextCursor continues the list after this page, empty on the last one.
	// Sent back as ?cursor=, it pages by (created_at, id) instead of by offset,
	// so a sign-up while somebody pages neither repeats nor skips a person.
	NextCursor string `json:"next_cursor,omitempty"`
	Counts     struct {
		Verified int `json:"verified"`
		Locked   int `json:"locked"`
		Homeless int `json:"homeless"`
		SignedIn int `json:"signed_in"`
	} `json:"counts"`
}

const rosterPageSize = 100

// ErrBadCursor is a cursor this service did not issue.
var ErrBadCursor = errors.New("the cursor is not one this list issued")

// List reads the roster from an offset.
//
// The counts are of the whole population rather than of the page: they are
// what the screen is for, and a "verified" figure that changed as somebody
// paged would be worse than no figure.
//
// Offset paging is kept for the console as it is today; ListAfter is the
// keyset form every page carries a cursor for.
func (s *Service) List(ctx context.Context, search, filter string, offset int) (Roster, error) {
	if offset < 0 {
		offset = 0
	}
	return s.list(ctx, search, filter, offset, nil)
}

// ListAfter reads the page that follows cursor.
func (s *Service) ListAfter(ctx context.Context, search, filter, cursor string) (Roster, error) {
	after, err := decodeCursor(cursor)
	if err != nil {
		return Roster{}, err
	}
	return s.list(ctx, search, filter, 0, &after)
}

type rosterKey struct {
	CreatedAt time.Time
	ID        string
}

func encodeCursor(key rosterKey) string {
	return base64.RawURLEncoding.EncodeToString(
		[]byte(key.CreatedAt.UTC().Format(time.RFC3339Nano) + "|" + key.ID))
}

func decodeCursor(cursor string) (rosterKey, error) {
	raw, err := base64.RawURLEncoding.DecodeString(cursor)
	if err != nil {
		return rosterKey{}, ErrBadCursor
	}
	at, id, ok := strings.Cut(string(raw), "|")
	// A UUID, not merely 36 characters: anything else reaches ::uuid in SQL
	// and becomes a 500 instead of the 400 a malformed cursor deserves.
	if _, err := uuid.Parse(id); !ok || len(id) != 36 || err != nil {
		return rosterKey{}, ErrBadCursor
	}
	created, err := time.Parse(time.RFC3339Nano, at)
	if err != nil {
		return rosterKey{}, ErrBadCursor
	}
	return rosterKey{CreatedAt: created, ID: id}, nil
}

func (s *Service) list(ctx context.Context, search, filter string, offset int, after *rosterKey) (Roster, error) {
	ctx = operator.Scoped(ctx)
	search = strings.TrimSpace(search)
	var roster Roster
	roster.People = []Person{}

	if err := s.db.QueryRow(ctx, `
		SELECT count(*),
		       count(*) FILTER (WHERE e.user_id IS NOT NULL),
		       count(*) FILTER (WHERE u.locked_until IS NOT NULL AND u.locked_until > NOW()),
		       count(*) FILTER (WHERE NOT EXISTS (
		           SELECT 1 FROM workspace.memberships m JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation' WHERE m.user_id = u.id)),
		       count(*) FILTER (WHERE EXISTS (
		           SELECT 1 FROM workspace.sessions s
		            WHERE s.user_id = u.id AND s.revoked_at IS NULL AND s.expires_at > NOW()))
		  FROM registry.users u
		  LEFT JOIN registry.user_eid_identities e ON e.user_id = u.id`).
		Scan(&roster.Total, &roster.Counts.Verified, &roster.Counts.Locked,
			&roster.Counts.Homeless, &roster.Counts.SignedIn); err != nil {
		return Roster{}, fmt.Errorf("control plane: count the people: %w", err)
	}

	var afterAt *time.Time
	var afterID *string
	if after != nil {
		afterAt, afterID = &after.CreatedAt, &after.ID
	}
	// The page is chosen first and the per-person figures are computed for its
	// hundred rows only. As correlated subqueries in the select list they were
	// evaluated for every row the filter let through, before the LIMIT.
	//
	// The search is ILIKE '%x%' on purpose — the help desk types a fragment of
	// an address or a name — and migration 00120's trigram indexes serve it.
	rows, err := s.db.Query(ctx, `
		WITH page AS (
			SELECT u.id, u.email, u.name, u.locked_until, u.active, u.created_at,
			       e.user_id IS NOT NULL AS verified
			  FROM registry.users u
			  LEFT JOIN registry.user_eid_identities e ON e.user_id = u.id
			 WHERE ($1::varchar = '' OR u.email ILIKE '%' || $1::varchar || '%' OR u.name ILIKE '%' || $1::varchar || '%')
			   AND ($2::varchar <> 'verified' OR e.user_id IS NOT NULL)
			   AND ($2::varchar <> 'locked'   OR (u.locked_until IS NOT NULL AND u.locked_until > NOW()))
			   AND ($2::varchar <> 'homeless' OR NOT EXISTS (
			           SELECT 1 FROM workspace.memberships m JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation' WHERE m.user_id = u.id))
			   AND ($5::timestamptz IS NULL OR (u.created_at, u.id) < ($5::timestamptz, $6::uuid))
			 ORDER BY u.created_at DESC, u.id DESC
			 LIMIT $3::int OFFSET $4::int
		)
		SELECT p.id::text, p.email, p.name, p.verified,
		       sso.n, mem.n, ses.open, ses.last_seen,
		       p.locked_until, p.active, p.created_at
		  FROM page p
		  LEFT JOIN LATERAL (
		       SELECT count(*) AS n FROM registry.user_sso_identities i WHERE i.user_id = p.id) sso ON true
		  LEFT JOIN LATERAL (
		       SELECT count(*) AS n FROM workspace.memberships m JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation' WHERE m.user_id = p.id) mem ON true
		  LEFT JOIN LATERAL (
		       SELECT count(*) FILTER (WHERE s.revoked_at IS NULL AND s.expires_at > NOW()) AS open,
		              max(s.last_seen_at) AS last_seen
		         FROM workspace.sessions s WHERE s.user_id = p.id) ses ON true
		 ORDER BY p.created_at DESC, p.id DESC`,
		// One past the page: a next page is known to exist rather than guessed
		// from a page that happens to be exactly full.
		search, filter, rosterPageSize+1, offset, afterAt, afterID)
	if err != nil {
		return Roster{}, fmt.Errorf("control plane: list the people: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var person Person
		if err := rows.Scan(&person.ID, &person.Email, &person.Name, &person.Verified,
			&person.Providers, &person.Organisations, &person.Sessions,
			&person.LastSeenAt, &person.LockedUntil, &person.Active, &person.CreatedAt); err != nil {
			return Roster{}, fmt.Errorf("control plane: read a person: %w", err)
		}
		roster.People = append(roster.People, person)
	}
	if err := rows.Err(); err != nil {
		return Roster{}, fmt.Errorf("control plane: list the people: %w", err)
	}
	if len(roster.People) > rosterPageSize {
		roster.People = roster.People[:rosterPageSize]
		last := roster.People[len(roster.People)-1]
		roster.NextCursor = encodeCursor(rosterKey{CreatedAt: last.CreatedAt, ID: last.ID})
	}
	return roster, nil
}

// Identity is one way an account can be signed into.
type Identity struct {
	Kind string `json:"kind"`
	// Subject is the identifier the provider knows them by — a registration
	// number for e-ID, an issuer's subject for a federated provider.
	Subject    string     `json:"subject"`
	Detail     string     `json:"detail"`
	LinkedAt   time.Time  `json:"linked_at"`
	LastSeenAt *time.Time `json:"last_seen_at"`
}

// MaskNationalID keeps the first two and last two characters of a national
// identifier and stars the rest: "УБ12345678" reads "УБ******78".
//
// The support screen needs to tell "this account is e-ID-verified, and it is
// roughly this person" when somebody rings up; it does not need the whole
// register number, and every operator who opens the page would otherwise see
// it. Nothing in the console acts on the value — the frontend only displays it.
// A person_etsi fallback loses its "PNOMN-" prefix first, so the two letters
// kept are the identifier's own. Exported for the tenants directory, whose
// people picker shows the same identifier to the same operators.
func MaskNationalID(id string) string {
	id = strings.TrimSpace(id)
	if strings.HasPrefix(strings.ToUpper(id), "PNO") {
		if _, rest, found := strings.Cut(id, "-"); found {
			id = rest
		}
	}
	runes := []rune(id)
	if len(runes) <= 4 {
		return strings.Repeat("*", len(runes))
	}
	return string(runes[:2]) + strings.Repeat("*", len(runes)-4) + string(runes[len(runes)-2:])
}

// Membership is one organisation this person belongs to, and as what.
type Membership struct {
	TenantID   string    `json:"tenant_id"`
	TenantName string    `json:"tenant_name"`
	Slug       string    `json:"slug"`
	Roles      []string  `json:"roles"`
	JoinedAt   time.Time `json:"joined_at"`
}

// Session is a way in that is open right now.
type Session struct {
	ID         string     `json:"id"`
	TenantID   *string    `json:"tenant_id"`
	CreatedAt  time.Time  `json:"created_at"`
	LastSeenAt *time.Time `json:"last_seen_at"`
	ExpiresAt  time.Time  `json:"expires_at"`
}

// Visit is an operator having looked at the platform as this person.
type Visit struct {
	OperatorEmail string    `json:"operator_email"`
	Reason        string    `json:"reason"`
	CreatedAt     time.Time `json:"created_at"`
}

// Detail is everything this console holds about one person.
type Detail struct {
	Person
	Identities  []Identity   `json:"identities"`
	Memberships []Membership `json:"memberships"`
	// OpenSessions is the list; Person.Sessions above is how many there are.
	// Two names because they are two things, and one name would shadow the
	// count the roster row carries.
	OpenSessions []Session `json:"open_sessions"`
	Visits       []Visit   `json:"impersonations"`
	// TOTPEnabled is a confirmed authenticator; the help desk's 2FA reset
	// removes it.
	TOTPEnabled bool      `json:"totp_enabled"`
	Passkeys    []Passkey `json:"passkeys"`
	// DeletionScheduledAt is when the account is removed, nil when it is not
	// on the deletion list.
	DeletionScheduledAt *time.Time `json:"deletion_scheduled_at"`
}

// Passkey is one of somebody's passkeys: its name and when it was used, never
// the credential itself.
type Passkey struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	CreatedAt  time.Time  `json:"created_at"`
	LastUsedAt *time.Time `json:"last_used_at"`
}

// Read assembles it.
func (s *Service) Read(ctx context.Context, id string) (Detail, error) {
	ctx = operator.Scoped(ctx)
	detail := Detail{
		Identities: []Identity{}, Memberships: []Membership{},
		OpenSessions: []Session{}, Visits: []Visit{}, Passkeys: []Passkey{},
	}

	err := s.db.QueryRow(ctx, `
		SELECT u.id::text, u.email, u.name,
		       e.user_id IS NOT NULL,
		       (SELECT count(*) FROM registry.user_sso_identities i WHERE i.user_id = u.id),
		       (SELECT count(*) FROM workspace.memberships m JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation' WHERE m.user_id = u.id),
		       (SELECT count(*) FROM workspace.sessions s
		         WHERE s.user_id = u.id AND s.revoked_at IS NULL AND s.expires_at > NOW()),
		       (SELECT max(s.last_seen_at) FROM workspace.sessions s WHERE s.user_id = u.id),
		       u.locked_until, u.active, u.created_at, u.deletion_scheduled_at,
		       EXISTS (SELECT 1 FROM registry.user_totp t WHERE t.user_id = u.id AND t.confirmed_at IS NOT NULL)
		  FROM registry.users u
		  LEFT JOIN registry.user_eid_identities e ON e.user_id = u.id
		 WHERE u.id = $1::uuid`, id).
		Scan(&detail.ID, &detail.Email, &detail.Name, &detail.Verified, &detail.Providers,
			&detail.Organisations, &detail.Sessions, &detail.LastSeenAt,
			&detail.LockedUntil, &detail.Active, &detail.CreatedAt,
			&detail.DeletionScheduledAt, &detail.TOTPEnabled)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return Detail{}, operator.NotFound("no such person")
	case err != nil:
		if operator.IsInvalidUUID(err) {
			return Detail{}, operator.NotFound("no such person")
		}
		return Detail{}, fmt.Errorf("control plane: read the person: %w", err)
	}

	// Every way in, in one list. e-ID first: it is the one that says a person
	// proved who they are rather than that a provider vouched for an address.
	var eid Identity
	err = s.db.QueryRow(ctx, `
		SELECT COALESCE(reg_number, civil_id, person_etsi),
		       TRIM(COALESCE(surname, '') || ' ' || COALESCE(given_name, '')),
		       linked_at, last_seen_at
		  FROM registry.user_eid_identities WHERE user_id = $1::uuid`, id).
		Scan(&eid.Subject, &eid.Detail, &eid.LinkedAt, &eid.LastSeenAt)
	if err == nil {
		eid.Kind = "eid"
		eid.Subject = MaskNationalID(eid.Subject)
		detail.Identities = append(detail.Identities, eid)
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return Detail{}, fmt.Errorf("control plane: read the e-ID identity: %w", err)
	}

	rows, err := s.db.Query(ctx, `
		SELECT issuer, subject, COALESCE(email, ''), linked_at, last_seen_at
		  FROM registry.user_sso_identities WHERE user_id = $1::uuid ORDER BY linked_at`, id)
	if err != nil {
		return Detail{}, fmt.Errorf("control plane: read the federated identities: %w", err)
	}
	for rows.Next() {
		var identity Identity
		var issuer string
		if err := rows.Scan(&issuer, &identity.Subject, &identity.Detail,
			&identity.LinkedAt, &identity.LastSeenAt); err != nil {
			rows.Close()
			return Detail{}, fmt.Errorf("control plane: read a federated identity: %w", err)
		}
		identity.Kind = issuer
		detail.Identities = append(detail.Identities, identity)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return Detail{}, err
	}

	rows, err = s.db.Query(ctx, `
		SELECT t.id::text, t.name, t.slug, m.created_at,
		       COALESCE(array_agg(r.code ORDER BY r.code) FILTER (WHERE r.code IS NOT NULL), '{}')
		  FROM workspace.memberships m
		  JOIN registry.tenants t ON t.id = m.tenant_id AND t.kind = 'organisation'
		  LEFT JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		  LEFT JOIN workspace.roles r ON r.id = mr.role_id
		 WHERE m.user_id = $1::uuid
		 GROUP BY t.id, t.name, t.slug, m.created_at
		 ORDER BY t.name`, id)
	if err != nil {
		return Detail{}, fmt.Errorf("control plane: read the memberships: %w", err)
	}
	for rows.Next() {
		var membership Membership
		if err := rows.Scan(&membership.TenantID, &membership.TenantName, &membership.Slug,
			&membership.JoinedAt, &membership.Roles); err != nil {
			rows.Close()
			return Detail{}, fmt.Errorf("control plane: read a membership: %w", err)
		}
		detail.Memberships = append(detail.Memberships, membership)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return Detail{}, err
	}

	rows, err = s.db.Query(ctx, `
		SELECT id::text, tenant_id::text, created_at, last_seen_at, expires_at
		  FROM workspace.sessions
		 WHERE user_id = $1::uuid AND revoked_at IS NULL AND expires_at > NOW()
		 ORDER BY last_seen_at DESC NULLS LAST LIMIT 25`, id)
	if err != nil {
		return Detail{}, fmt.Errorf("control plane: read the sessions: %w", err)
	}
	if detail.OpenSessions, err = pgx.AppendRows(detail.OpenSessions, rows, pgx.RowToStructByPos[Session]); err != nil {
		return Detail{}, fmt.Errorf("control plane: read a session: %w", err)
	}

	// Who has looked at the platform as them. A person is entitled to that
	// answer, and the operator reading this screen is the one who has to give
	// it.
	rows, err = s.db.Query(ctx, `
		SELECT operator_email, reason, created_at
		  FROM registry.operator_impersonations
		 WHERE user_id = $1::uuid ORDER BY created_at DESC LIMIT 25`, id)
	if err != nil {
		return Detail{}, fmt.Errorf("control plane: read the impersonations: %w", err)
	}
	if detail.Visits, err = pgx.AppendRows(detail.Visits, rows, pgx.RowToStructByPos[Visit]); err != nil {
		return Detail{}, fmt.Errorf("control plane: read an impersonation: %w", err)
	}

	rows, err = s.db.Query(ctx, `
		SELECT id::text, name, created_at, last_used_at
		  FROM registry.user_passkeys
		 WHERE user_id = $1::uuid ORDER BY created_at`, id)
	if err != nil {
		return Detail{}, fmt.Errorf("control plane: read the passkeys: %w", err)
	}
	if detail.Passkeys, err = pgx.AppendRows(detail.Passkeys, rows, pgx.RowToStructByPos[Passkey]); err != nil {
		return Detail{}, fmt.Errorf("control plane: read a passkey: %w", err)
	}
	return detail, nil
}
