/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Asking an organisation to let you in.
 *
 * Until this existed the only way into an organisation was an invitation:
 * somebody there, or an operator, chose you and sent a link. Migration 00085
 * made that gap visible — a person with no membership can now sign in and land
 * in a workspace of their own, and from there had nowhere to go but wait.
 *
 * The request is the person's, so it starts here. The row it makes lives in the
 * organisation being asked, because that is where it is answered; the person
 * sees it through the same projection everything else on this screen comes
 * through (registry.request_to_join).
 */

package person

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/platform/joinform"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// CoreApp is what the platform publishes under.
//
// A module id shaped like every other one, because person_items does not know
// the difference and should not: the day an app publishes beside this, the two
// rows are the same kind of thing and sort together.
const CoreApp = "io.gerege.nexus.core"

// ErrNotAsked is a slug nobody here answers to. Kept apart from the rest so a
// handler can say "no such organisation" without leaking whether one exists
// under a different name.
var ErrNotAsked = errors.New("no organisation answers to that name")

// Ask records that this person would like to join an organisation.
//
// The write crosses a workspace boundary — the asker is bound to their own and
// the row belongs to the organisation's — so it goes through
// registry.request_to_join, which is the only thing allowed to make that
// crossing and is deliberately narrow about it. Everything this function adds
// is the part that is not a database rule: turning the outcome into something
// the person can read.
func (s *Store) Ask(ctx context.Context, userID, slug, message string) (Outcome, error) {
	slug = strings.ToLower(strings.TrimSpace(slug))
	if slug == "" {
		return Outcome{}, ErrNotAsked
	}

	var requestID, tenantID, tenantName string
	var joined bool
	err := s.db.QueryRow(ctx,
		`SELECT request_id::text, workspace_id::text, workspace_name, joined
		   FROM registry.request_to_join($1::uuid, $2::text, $3::text)`,
		userID, slug, message).Scan(&requestID, &tenantID, &tenantName, &joined)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Outcome{}, ErrNotAsked
		}
		return Outcome{}, fmt.Errorf("ask %q to let this person in: %w", slug, err)
	}

	// The status the person's own copy carries is the one the organisation's
	// row already has. An open organisation decided at the moment of asking —
	// by its policy rather than by a person — and a projection that said
	// PENDING there would be a screen telling somebody to wait for an answer
	// they have already been given.
	status := StatusPending
	if joined {
		status = StatusAccepted
	}

	// The person's own copy. Published rather than read back, because the row
	// itself is in a workspace this session cannot see — which is the whole
	// reason the projection exists.
	if err := s.PublishTo(ctx, userID, nexus.PersonItem{
		SourceApp:           CoreApp,
		SourceRef:           requestID,
		ProviderWorkspaceID: tenantID,
		Code:                JoinRequestCode,
		Status:              status,
		Answer:              "",
	}); err != nil {
		return Outcome{}, err
	}
	return Outcome{Joined: joined, RequestID: requestID, WorkspaceID: tenantID, WorkspaceName: tenantName}, nil
}

// Outcome is what happened, because two things can: an organisation that
// answers requests took one, or an open organisation let the person straight
// in. The screen says something different in each case and the workspace list
// only needs reloading in the second, so the caller is told which.
type Outcome struct {
	Joined bool
	// RequestID is the join request the asking made or found; the answers to
	// the organisation's form are written onto it (Answer).
	RequestID     string
	WorkspaceID   string
	WorkspaceName string
}

// The three states a join request is in, named once.
//
// They are the platform's own words and travel to the screen unchanged —
// person_items does not interpret a status, it stores one. Written as constants
// because the same three strings are set here, checked in the decision below
// and asserted in the tests, and a typo in any of the three is a request that
// silently never leaves the queue.
const (
	JoinRequestCode = "join_request"
	StatusPending   = nexus.RequestPending
	StatusAccepted  = nexus.RequestAccepted
	StatusDeclined  = nexus.RequestDeclined
)

// JoinForm is an organisation's join form as an asking person reads it, or
// ErrNotAsked for a slug no organisation answers to. A signed-in session reads
// every organisation's row (00106), so this needs no wider door than Ask's.
func (s *Store) JoinForm(ctx context.Context, slug string) ([]joinform.Field, error) {
	var raw []byte
	err := s.db.QueryRow(ctx,
		`SELECT join_fields FROM registry.tenants WHERE slug = $1 AND kind = 'organisation'`,
		strings.ToLower(strings.TrimSpace(slug))).Scan(&raw)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotAsked
	}
	if err != nil {
		return nil, fmt.Errorf("read the join form of %q: %w", slug, err)
	}
	return joinform.Parse(raw), nil
}

// Answer writes a person's checked answers onto their join request. Asking
// again while the request is open finds the same request (00089, rule 3), so
// answering again replaces what was said.
func (s *Store) Answer(ctx context.Context, userID, requestID string, answers map[string]string) error {
	raw, err := json.Marshal(answers)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `SELECT registry.answer_join_request($1::uuid, $2::uuid, $3::jsonb)`, userID, requestID, string(raw))
	return err
}

// ErrNoOpenRequest is a request that is not this person's, or already answered: nothing to take back.
var ErrNoOpenRequest = errors.New("no open request of yours")

// Withdraw takes back a join request this person sent that nobody has answered yet: it leaves the
// organisation's queue (registry.withdraw_join_request, 00221) and the person's own copy reads CANCELLED.
func (s *Store) Withdraw(ctx context.Context, userID, requestID string) error {
	var tenantID string
	err := s.db.QueryRow(ctx, `SELECT registry.withdraw_join_request($1::uuid, $2::uuid)::text`, userID, requestID).Scan(&tenantID)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && (pgErr.Code == sqlstateNoDataFound || pgErr.Code == "22P02") {
		return ErrNoOpenRequest
	}
	if err != nil {
		return fmt.Errorf("withdraw join request %s: %w", requestID, err)
	}
	return s.PublishTo(ctx, userID, nexus.PersonItem{
		SourceApp:           CoreApp,
		SourceRef:           requestID,
		ProviderWorkspaceID: tenantID,
		Code:                JoinRequestCode,
		Status:              nexus.RequestCancelled,
	})
}

// Door is what the organisation's public join page shows before anybody signs
// in: its name, how it lets people in, and what it will ask.
type Door struct {
	Slug       string           `json:"slug"`
	Name       string           `json:"name"`
	JoinPolicy string           `json:"join_policy"`
	Fields     []joinform.Field `json:"fields"`
	// Accepting is false for a suspended organisation, one being deleted, or
	// one its administrator closed to citizens (join_policy "closed"):
	// the page says so rather than offering a button that cannot work.
	Accepting bool `json:"accepting"`
}

// Door reads an organisation's door as the public role (00151, 00153): the
// columns granted to it and nothing else, whoever happens to be signed in.
func (s *Store) Door(ctx context.Context, slug string) (Door, error) {
	d := Door{Slug: strings.ToLower(strings.TrimSpace(slug))}
	err := nexus.PublicRead(ctx, s.db, func(q nexus.PublicQuerier) error {
		var raw []byte
		var suspended, deleting bool
		if err := q.QueryRow(ctx, `SELECT name, join_policy, join_fields, suspended_at IS NOT NULL, deletion_scheduled_at IS NOT NULL
			  FROM registry.tenants WHERE slug = $1 AND kind = 'organisation'`, d.Slug).
			Scan(&d.Name, &d.JoinPolicy, &raw, &suspended, &deleting); err != nil {
			return err
		}
		d.Fields, d.Accepting = joinform.Parse(raw), !suspended && !deleting && d.JoinPolicy != "closed"
		return nil
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return Door{}, ErrNotAsked
	}
	return d, err
}
