/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operators

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
)

// OwnSession is one of the caller's open console sessions, as the profile
// screen lists them. The token's digest is never part of it: it is what a
// session is looked up by, and nothing outside the store needs it.
//
// The address is shown whole, as the audit trail and the profile dashboard
// already show it to operators: it is the operator's own, and a masked one
// would not tell them which device to worry about.
type OwnSession struct {
	ID         string    `json:"id"`
	UserAgent  string    `json:"user_agent"`
	IPAddress  string    `json:"ip_address"`
	CreatedAt  time.Time `json:"created_at"`
	LastSeenAt time.Time `json:"last_seen_at"`
	ExpiresAt  time.Time `json:"expires_at"`
	SteppedUp  bool      `json:"stepped_up"`
	// Current is the session the request was made with.
	Current bool `json:"current"`
}

// openOwnSessions is the predicate every query here shares: the caller's own
// rows ($1), and only those that could still authenticate — the same three
// clocks Resolve checks.
const openOwnSessions = `operator_id = $1::uuid
	    AND revoked_at IS NULL
	    AND expires_at > NOW()
	    AND last_seen_at > NOW() - $2::interval`

// MySessions lists the caller's own open sessions, newest first. The
// operator_id filter is the whole of the restriction — operator_sessions has no
// row-level security, its protection is the operator role's grants — so it is
// taken from the session, never from the request.
func (s *Service) MySessions(ctx context.Context, sess operator.Session) ([]OwnSession, error) {
	rows, err := s.db.Query(operator.Scoped(ctx),
		`SELECT id::text, user_agent, ip_address, created_at, last_seen_at, expires_at,
		        stepped_up_at IS NOT NULL AND stepped_up_at > NOW() - $3::interval,
		        token_hash = $4
		   FROM operator.operator_sessions
		  WHERE `+openOwnSessions+`
		  ORDER BY created_at DESC`,
		sess.ID, operator.SessionIdleTimeout.String(), operator.StepUpWindow.String(),
		secrethash.Hex(sess.Token))
	if err != nil {
		return nil, fmt.Errorf("read the sessions: %w", err)
	}
	sessions, err := pgx.CollectRows(rows, pgx.RowToStructByPos[OwnSession])
	if err != nil {
		return nil, fmt.Errorf("read a session: %w", err)
	}
	return sessions, nil
}

// RevokeMySession ends one of the caller's own sessions.
//
// Somebody else's id answers exactly as an unknown one does — 404 — so the
// route says nothing about which ids exist. The session making the request is
// refused: ending it is signing out, which DELETE /session does and also clears
// the cookie.
//
// Neither this nor RevokeOtherSessions asks for the second factor or a
// password. Step-up guards actions that widen what an account can reach
// (linking e-ID, adding an operator) and the current password guards the one
// self action that could lock the owner out (/me/password). Ending one's own
// sessions only narrows access, and anybody it signs out — the owner on another
// device included — gets back in with the password and code they still hold.
// Asking for a code here would put a hurdle in front of the very response to a
// session that should not exist.
func (s *Service) RevokeMySession(ctx context.Context, sess operator.Session, id string) error {
	return s.op.Record(ctx, sess, operator.Change{
		Action:     "operator.sessions.revoke",
		TargetType: "operator_session",
		TargetID:   id,
	}, func(ctx context.Context, tx pgx.Tx) error {
		var current bool
		err := tx.QueryRow(ctx,
			`SELECT token_hash = $3 FROM operator.operator_sessions
			  WHERE id = $4::uuid AND `+openOwnSessions+`
			  FOR UPDATE`,
			sess.ID, operator.SessionIdleTimeout.String(), secrethash.Hex(sess.Token), id).Scan(&current)
		switch {
		case errors.Is(err, pgx.ErrNoRows), operator.IsInvalidUUID(err):
			return operator.NotFound("no such session")
		case err != nil:
			return fmt.Errorf("read the session: %w", err)
		case current:
			return operator.Invalid("this is the session you are using; sign out instead")
		}
		_, err = tx.Exec(ctx,
			`UPDATE operator.operator_sessions SET revoked_at = NOW()
			  WHERE id = $2::uuid AND operator_id = $1::uuid AND revoked_at IS NULL`, sess.ID, id)
		return err
	})
}

// RevokeOtherSessions ends every open session of the caller's except the one
// making the request, and answers how many it ended — open ones only, so the
// number is the number the list showed. No second factor, for the reason
// RevokeMySession gives.
func (s *Service) RevokeOtherSessions(ctx context.Context, sess operator.Session) (int64, error) {
	if sess.Token == "" {
		// An empty digest would keep nothing and quietly end every session,
		// this one included; the caller asked to keep one.
		return 0, errors.New("revoke other sessions: no session to keep")
	}
	var revoked int64
	err := s.op.Record(ctx, sess, operator.Change{
		Action:     "operator.sessions.revoke_others",
		TargetType: "operator",
		TargetID:   sess.ID,
	}, func(ctx context.Context, tx pgx.Tx) error {
		tag, err := tx.Exec(ctx,
			`UPDATE operator.operator_sessions SET revoked_at = NOW()
			  WHERE `+openOwnSessions+` AND token_hash <> $3`,
			sess.ID, operator.SessionIdleTimeout.String(), secrethash.Hex(sess.Token))
		if err != nil {
			return err
		}
		revoked = tag.RowsAffected()
		return nil
	})
	if err != nil {
		return 0, err
	}
	return revoked, nil
}

func (s *Service) handleMySessions(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	sessions, err := s.MySessions(r.Context(), sess)
	if err != nil {
		operator.Fail(w, err, "could not read the sessions")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"sessions": sessions})
}

func (s *Service) handleRevokeMySession(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	if err := s.RevokeMySession(r.Context(), sess, chi.URLParam(r, "id")); err != nil {
		operator.Fail(w, err, "could not end the session")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "revoked"})
}

func (s *Service) handleRevokeOtherSessions(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	revoked, err := s.RevokeOtherSessions(r.Context(), sess)
	if err != nil {
		operator.Fail(w, err, "could not end the other sessions")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"status": "revoked", "revoked": revoked})
}
