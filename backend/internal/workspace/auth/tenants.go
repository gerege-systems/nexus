/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Which organisation an account signs into when it does not say.
 *
 * Asked by three paths — a password sign-in, an e-ID one and a federated one —
 * which is why it is here rather than beside any of them.
 */

package auth

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
)

// ErrNoOrganisation means the account is real and the identity is theirs, but
// they belong to no organisation.
//
// It no longer stops a sign-in. Since migration 00085 everybody has somewhere
// to sign in to — their own home workspace — so this says "not a member of any
// organisation", which is a thing a screen may want to know and not a refusal.
// It is returned by FirstOrganisationFor and by nothing on the sign-in path.
var ErrNoOrganisation = errors.New("this account does not belong to any organisation")

// FirstTenantFor is the workspace a session for this person opens in: the one
// they last worked in (LastTenantFor), else their own home («Миний гэр»),
// unless the deployment says otherwise (settings.SignInLanding, below).
//
// Where the door opens and whether somebody has a personal space are two
// questions, and they were run together four times — an employee got no home,
// then everybody got one only if they worked nowhere, and so on. The home is
// made for everybody. Every sign-in landed there from 2026-09-25 — one
// predictable starting point, the organisations a click away — until
// 2026-11-20 (docs/PORTALS.md, step 7): somebody who works in their
// organisation every day was making that click every morning, so the session
// now opens where the last one was. A first sign-in, or one after the last
// session has been swept (a week past its expiry), still opens at home.
//
// An organisation is only the fallback when the home cannot be made. Somebody
// with an organisation to open should not be kept out of it because the
// workspace they were going to land in has failed to be made; the failure is
// logged, and returned when there is nowhere else to go.
//
// The cost is one row in registry.tenants per person, which is what migration
// 00092 was for: a personal space is seeded with one role rather than an
// organisation's three, and at a million people that is half the database it
// would otherwise be.
//
// A deployment where everybody signs in to work in one organisation — a
// kiosk's administration — sets AUTH_SIGNIN_LANDING=organisation, and a
// session with nowhere to return to opens in the oldest organisation the
// person belongs to. Somebody who belongs to none still opens at home, so the
// setting never turns anybody away. The home is made either way: the switcher
// lists it only once it exists, and a person who always lands in their
// organisation would otherwise never get one to switch to.
func (h *Handlers) FirstTenantFor(ctx context.Context, userID string) (string, error) {
	home, homeErr := h.HomeFor(ctx, userID)

	if last := h.LastTenantFor(ctx, userID); last != "" {
		return last, nil
	}

	if settings.Get(settings.SignInLanding) == settings.LandingOrganisation {
		tenantID, err := h.FirstOrganisationFor(ctx, userID)
		if err == nil {
			if homeErr != nil {
				slog.Warn("could not make this person's home; opening their organisation",
					"user_id", userID, "error", homeErr)
			}
			return tenantID, nil
		}
		if !errors.Is(err, ErrNoOrganisation) {
			return "", err
		}
	}

	if homeErr == nil {
		return home, nil
	}

	slog.Warn("could not open this person's home; trying an organisation",
		"user_id", userID, "error", homeErr)
	tenantID, err := h.FirstOrganisationFor(ctx, userID)
	if err == nil {
		return tenantID, nil
	}
	if !errors.Is(err, ErrNoOrganisation) {
		return "", err
	}
	return "", homeErr
}

// LastTenantFor is the workspace this person last worked in: the one their
// newest session was in. "" when there is none to return to.
//
// A session row is the record already kept: a switch rotates the token into a
// new row (SessionStore.SwitchTenant), so the newest row is the last workspace
// chosen, and no column has to be kept in step with it. It lasts as long as
// housekeeping keeps the row, a week past its expiry.
//
// Passed over for the session before: one an operator opened
// (impersonated_by) — that was their visit, not the person's work —, one in a
// workspace the person is no longer an active member of, which the session's
// own check would refuse on the first request, and one in a workspace that is
// suspended or being deleted, which IssueSession would refuse: a person must
// still be able to sign in when the organisation they last used has been
// closed. With none left, the sign-in opens where it would have before.
func (h *Handlers) LastTenantFor(ctx context.Context, userID string) string {
	var tenantID string
	err := h.db.QueryRow(ctx,
		`SELECT s.tenant_id::text
		   FROM workspace.sessions s
		  WHERE s.user_id = $1::uuid AND s.tenant_id IS NOT NULL AND s.impersonated_by IS NULL
		    AND EXISTS (SELECT 1 FROM workspace.memberships m
		                 WHERE m.user_id = s.user_id AND m.tenant_id = s.tenant_id AND m.active)
		    AND EXISTS (SELECT 1 FROM registry.tenants t
		                 WHERE t.id = s.tenant_id AND t.suspended_at IS NULL AND t.deletion_scheduled_at IS NULL)
		  ORDER BY s.created_at DESC
		  LIMIT 1`, userID).Scan(&tenantID)
	if err != nil {
		if !errors.Is(err, pgx.ErrNoRows) {
			// A sign-in still opens, at home: where it lands is a convenience.
			slog.Warn("could not read where this person last worked", "user_id", userID, "error", err)
		}
		return ""
	}
	return tenantID
}

// FirstOrganisationFor is the oldest organisation this person belongs to.
//
// Homes are excluded by kind rather than by owner: a home is not an
// organisation whichever way it was made, and a query that filtered on
// owner_user_id would start returning them the day anything else sets it.
//
// Only an active membership counts: a session opened in an organisation the
// person was removed from fails its own membership check (session.go) on the
// first request, so choosing it would be a sign-in that lands nowhere.
func (h *Handlers) FirstOrganisationFor(ctx context.Context, userID string) (string, error) {
	var tenantID string
	err := h.db.QueryRow(ctx,
		`SELECT m.tenant_id::text
		   FROM workspace.memberships m
		   JOIN registry.tenants t ON t.id = m.tenant_id
		  WHERE m.user_id = $1 AND m.active AND t.kind = 'organisation'
		  ORDER BY m.created_at, m.tenant_id LIMIT 1`, userID).Scan(&tenantID)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrNoOrganisation
	}
	return tenantID, err
}

// HomeFor is this person's own workspace, made on first use.
//
// Lazy rather than created with the account, because most accounts are made by
// an administrator adding somebody to an organisation and a home nobody ever
// opens is a row, a profile, a set of roles and a quota bucket that exist to be
// counted. The first sign-in that needs one is the first evidence anybody does.
//
// The race is real and is settled by the database: two tabs signing in at once
// both find no home and both insert. The partial unique index makes the second
// insert fail, and the loser reads the winner's row — which is why the conflict
// is handled by re-reading rather than by a lock somebody has to remember.
func (h *Handlers) HomeFor(ctx context.Context, userID string) (string, error) {
	var tenantID string
	err := h.db.QueryRow(ctx,
		`SELECT id::text FROM registry.tenants WHERE owner_user_id = $1::uuid AND kind = 'personal'`,
		userID).Scan(&tenantID)
	if err == nil {
		// Found, and the membership is checked anyway.
		//
		// Owning a workspace and being a member of it are two rows, and
		// everything downstream reads the second: a home whose membership went
		// missing — removed by an administrator's sweep, or by a test — locks
		// its owner out of their own space with no way back, because nothing
		// else in the platform will ever make it again. Cheap to assert, and
		// the failure it prevents has no other repair.
		return tenantID, h.ensureHomeMembership(ctx, tenantID, userID)
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return "", err
	}

	tx, err := h.db.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	// The person's own name, so the switcher reads as a place rather than an
	// identifier. Empty is fine and stays empty: a name is not a precondition
	// for having somewhere to stand.
	var name string
	_ = tx.QueryRow(ctx, `SELECT name FROM registry.users WHERE id = $1::uuid`, userID).Scan(&name)
	if strings.TrimSpace(name) == "" {
		name = "Хувь хүн"
	}

	// The slug is derived from the user id rather than from the name: names
	// collide, are edited, and are somebody's actual name in a URL.
	slug := "home-" + strings.ReplaceAll(userID, "-", "")
	err = tx.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name, kind, owner_user_id)
		 VALUES ($1, $2, 'personal', $3::uuid)
		 ON CONFLICT DO NOTHING
		 RETURNING id::text`, slug, name, userID).Scan(&tenantID)
	if errors.Is(err, pgx.ErrNoRows) {
		// Somebody else got there first. Their row is as good as ours.
		if err = tx.QueryRow(ctx,
			`SELECT id::text FROM registry.tenants WHERE owner_user_id = $1::uuid AND kind = 'personal'`,
			userID).Scan(&tenantID); err != nil {
			return "", fmt.Errorf("read the home another sign-in just made: %w", err)
		}
	} else if err != nil {
		return "", fmt.Errorf("make this person a home: %w", err)
	}

	if err = tx.Commit(ctx); err != nil {
		return "", err
	}
	return tenantID, h.ensureHomeMembership(ctx, tenantID, userID)
}

// ensureHomeMembership is the second row a home needs.
//
// The membership is what the rest of the platform reads; the owner column is
// only how the home is found. Both, or a person owns a workspace they are not
// a member of and every screen refuses them — including the sign-in that was
// trying to open it.
func (h *Handlers) ensureHomeMembership(ctx context.Context, tenantID, userID string) error {
	if _, err := h.db.Exec(ctx,
		`INSERT INTO workspace.memberships (tenant_id, user_id)
		 SELECT $1::uuid, $2::uuid
		  WHERE NOT EXISTS (SELECT 1 FROM workspace.memberships
		                     WHERE tenant_id = $1::uuid AND user_id = $2::uuid)`,
		tenantID, userID); err != nil {
		return fmt.Errorf("make this person a member of their own home: %w", err)
	}
	return nil
}
