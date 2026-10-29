package auth

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/secrethash"
)

// RevokeAllForUser ends every session a person holds, on every device.
//
// It is what somebody needs after leaving a session open on a machine they no
// longer have, and what an operator needs when an account is suspected. The
// caller's own session goes with the rest: "sign out everywhere" that leaves
// the browser it was pressed in signed in is not what it says.
func (s *SessionStore) RevokeAllForUser(ctx context.Context, userID string) (int64, error) {
	return s.revokeForUser(ctx, userID, "")
}

// RevokeOthersForUser ends every session a person holds except the one making
// the request — the shape a password change wants: whoever just proved they
// know the new password stays signed in, and every other device that only
// knew the old one is signed out.
//
// keepTokenHash is the plaintext token's digest, the same hash Resolve looks
// sessions up by, never the token itself.
func (s *SessionStore) RevokeOthersForUser(ctx context.Context, userID, keepTokenHash string) (int64, error) {
	if keepTokenHash == "" {
		// An empty digest would keep nothing and quietly become "revoke all";
		// the caller asked to keep a session, so not having one is its bug.
		return 0, errors.New("revoke other sessions: no session to keep")
	}
	return s.revokeForUser(ctx, userID, keepTokenHash)
}

// revokeForUser ends a person's sessions — all of them, or all but the one
// whose digest is keepTokenHash — and every OAuth2 token this platform issued
// on their behalf, in one transaction.
//
// The tokens go with the sessions because they are the same authority carried
// further. A relying party holding a 30-day refresh chain for this person could
// otherwise go on minting access tokens after the password it was obtained
// under has been changed, or after "sign out everywhere" was pressed precisely
// because something was stolen — the one moment revocation exists for. The
// caller's own session surviving a password change does not extend to its
// tokens: nothing records which session a token was minted from, and a relying
// party whose grant ends can ask again, silently, while that session is live.
//
// It runs on the platform path. Both tables are under the tenant policies, and
// a request is bound to the organisation it is acting in: sessions and tokens
// the same person holds in their other organisations were invisible to the
// UPDATE, so "everywhere" meant "here". The rows are selected by the user id the
// caller resolved from its own session, which is the authorisation.
func (s *SessionStore) revokeForUser(ctx context.Context, userID, keepTokenHash string) (int64, error) {
	ctx = nexus.WithoutWorkspace(ctx)
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return 0, fmt.Errorf("revoke sessions: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	revoked, err := revokeIn(ctx, tx, userID, keepTokenHash)
	if err != nil {
		return 0, err
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, fmt.Errorf("revoke sessions: %w", err)
	}
	return revoked, nil
}

// RevokeAllForUserIn is RevokeAllForUser inside the caller's transaction, for
// a change that must not commit without it — a password set from a reset link
// (access.HandleCredentialRedeem). The transaction must be on the platform
// path, for the reason revokeForUser gives.
func RevokeAllForUserIn(ctx context.Context, tx pgx.Tx, userID string) error {
	_, err := revokeIn(ctx, tx, userID, "")
	return err
}

// revokeIn is revokeForUser's statements: sessions, then OAuth2 tokens, then
// device grants (device_grant.go) — a phone's refresh token is the same
// authority as a session, only longer-lived, so it ends with them.
func revokeIn(ctx context.Context, tx pgx.Tx, userID, keepTokenHash string) (int64, error) {
	tag, err := tx.Exec(ctx,
		`UPDATE workspace.sessions SET revoked_at = NOW()
		  WHERE user_id = $1 AND ($2::text = '' OR token_hash <> $2::text)
		    AND revoked_at IS NULL AND expires_at > NOW()`,
		userID, keepTokenHash)
	if err != nil {
		return 0, fmt.Errorf("revoke sessions: %w", err)
	}
	if _, err := tx.Exec(ctx,
		`UPDATE workspace.oauth2_tokens SET revoked_at = NOW()
		  WHERE user_id = $1 AND revoked_at IS NULL`, userID); err != nil {
		return 0, fmt.Errorf("revoke oauth2 tokens: %w", err)
	}
	if _, err := tx.Exec(ctx,
		`UPDATE registry.device_grants SET revoked_at = NOW()
		  WHERE user_id = $1 AND revoked_at IS NULL`, userID); err != nil {
		return 0, fmt.Errorf("revoke device grants: %w", err)
	}
	return tag.RowsAffected(), nil
}

// SignedInRecently reports whether the session behind token was opened, within
// the last `within`, by one of methods — the tenant plane's step-up.
//
// The console asks for an authenticator code again (it no longer does after sign-in);
// this plane has no second factor to ask for, but it has the sign-in itself.
// A session that was created a few minutes ago by eID is somebody who just
// proved who they are; one that is hours old is only a cookie, and a cookie is
// what gets stolen. The time is the database's, compared with the database's
// NOW(), so no replica's clock decides it. A session a switch of organisation
// produced counts from the original sign-in: SwitchTenant copies created_at.
//
// On the platform path because the lookup is by the digest of the caller's own
// token, which is its whole authority.
func (s *SessionStore) SignedInRecently(ctx context.Context, token string, within time.Duration, methods []string) (bool, error) {
	if token == "" {
		return false, nil
	}
	var fresh bool
	if err := s.db.QueryRow(nexus.WithoutWorkspace(ctx),
		`SELECT EXISTS (
		    SELECT 1 FROM workspace.sessions
		     WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()
		       AND impersonated_by IS NULL
		       AND auth_method = ANY($2::varchar[])
		       AND created_at > NOW() - make_interval(secs => $3::float8))`,
		secrethash.Hex(token), methods, within.Seconds()).Scan(&fresh); err != nil {
		return false, fmt.Errorf("read how recently the session signed in: %w", err)
	}
	return fresh, nil
}

// SignedInWithin is SignedInRecently that also says when: the session's
// sign-in time and whether it is within `within` by a strong method
// (StrongSignInMethods), by the person themselves. at is zero when no live
// session answers to token. The comparison is the database's NOW(), as above.
//
// It is what nexus.FreshSignIn asks (AsFreshSignInChecker), so a module's
// step-up and the core's own are one rule.
func (s *SessionStore) SignedInWithin(ctx context.Context, token string, within time.Duration) (time.Time, bool, error) {
	if token == "" {
		return time.Time{}, false, nil
	}
	var (
		at    time.Time
		fresh bool
	)
	err := s.db.QueryRow(nexus.WithoutWorkspace(ctx),
		`SELECT created_at,
		        impersonated_by IS NULL
		        AND auth_method = ANY($2::varchar[])
		        AND created_at > NOW() - make_interval(secs => $3::float8)
		   FROM workspace.sessions
		  WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()`,
		secrethash.Hex(token), StrongSignInMethods, within.Seconds()).Scan(&at, &fresh)
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, false, nil
	}
	if err != nil {
		return time.Time{}, false, fmt.Errorf("read when the session signed in: %w", err)
	}
	return at, fresh, nil
}

// AsFreshSignInChecker presents the session store as nexus.FreshSignInChecker.
func AsFreshSignInChecker(s *SessionStore) nexus.FreshSignInChecker { return s }
