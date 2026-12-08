package support

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"

	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
	"github.com/gerege-systems/nexus/backend/internal/platform/security"

	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus/backend/internal/platform/mailrail"
)

// The help desk (§3.B).
//
// Everything here is about somebody's *access*, never about their data: find
// the account, unlock it, end its sessions, send them a way back in. An
// operator using every function in this file learns a person's name, their
// address and which organisations they belong to — which is what was already
// on the tenant detail page — and nothing else. Reading what they keep on the
// platform is impersonation, and it lives in its own file with its own
// ceremony.
//
// The console cannot change a password, either. It sends a link; the person
// chooses the password themselves, on the platform's own hostname. That is the
// difference between helping somebody back in and being able to become them.
// The database enforces it: migration 00050 grants the console UPDATE on two
// named columns of `users` — the lockout counter and its expiry — and on
// nothing else.

// CredentialLinkTTL is how long an invitation or a reset stays usable.
//
// A day rather than an hour: these are sent to people who are locked out,
// often at the end of an afternoon, and a link that expires while they are
// asleep produces a second support request rather than a signed-in person.
const CredentialLinkTTL = 24 * time.Hour

var (
	// ErrUserNotFound is an account that is not there.
	ErrUserNotFound = errors.New("no such person")
	// ErrMailNotConfigured is a deployment that cannot send anything.
	ErrMailNotConfigured = errors.New("this deployment has no way to send mail")
)

// Person is one account, as the support screen shows it.
type Person struct {
	ID           string             `json:"id"`
	Email        string             `json:"email"`
	Name         string             `json:"name"`
	LockedUntil  *time.Time         `json:"locked_until"`
	FailedLogins int                `json:"failed_logins"`
	Sessions     int                `json:"sessions"`
	Memberships  []PersonMembership `json:"memberships"`
}

// PersonMembership is one organisation somebody belongs to.
type PersonMembership struct {
	TenantID   string   `json:"tenant_id"`
	TenantName string   `json:"tenant_name"`
	TenantSlug string   `json:"tenant_slug"`
	Roles      []string `json:"roles"`
	Suspended  bool     `json:"suspended"`
}

// peoplePageSize bounds a search. Support looks somebody up by address; a
// query that matches two hundred people is a query that needs narrowing, not a
// longer page.
const peoplePageSize = 50

// FindPeople searches by address or name.
//
// Deliberately not by anything else. A search that also matched, say, a
// telephone number or a registration number would turn the support screen into
// a way of finding out who somebody is — the console's remit is to help people
// who have already identified themselves to whoever is helping them.
func (s *Service) FindPeople(ctx context.Context, query string) ([]Person, error) {
	query = strings.TrimSpace(query)
	if len(query) < 3 {
		// Not an error: an empty search must not list every account on the
		// deployment, and "type three characters" is what the screen says.
		return []Person{}, nil
	}

	ctx, cancel := context.WithTimeout(operator.Scoped(ctx), operator.QueryTimeout)
	defer cancel()

	rows, err := s.db.Query(ctx,
		`SELECT u.id::text, u.email, u.name, u.locked_until, u.failed_login_attempts,
		        (SELECT count(*) FROM workspace.sessions s
		          WHERE s.user_id = u.id AND s.revoked_at IS NULL AND s.expires_at > NOW())
		   FROM registry.users u
		  WHERE u.email ILIKE '%' || $1 || '%' OR u.name ILIKE '%' || $1 || '%'
		  ORDER BY u.email
		  LIMIT $2`, query, peoplePageSize)
	if err != nil {
		return nil, fmt.Errorf("control plane: search for people: %w", err)
	}
	defer rows.Close()

	people := make([]Person, 0, 8)
	ids := make([]string, 0, 8)
	for rows.Next() {
		var person Person
		if err := rows.Scan(&person.ID, &person.Email, &person.Name,
			&person.LockedUntil, &person.FailedLogins, &person.Sessions); err != nil {
			return nil, fmt.Errorf("control plane: read a person: %w", err)
		}
		person.Memberships = []PersonMembership{}
		people = append(people, person)
		ids = append(ids, person.ID)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if len(people) == 0 {
		return people, nil
	}

	// One query for every membership rather than one per person: a support
	// screen showing fifty results would otherwise make fifty-one round trips.
	memberships, err := s.membershipsFor(ctx, ids)
	if err != nil {
		return nil, err
	}
	for i := range people {
		if found := memberships[people[i].ID]; found != nil {
			people[i].Memberships = found
		}
	}
	return people, nil
}

func (s *Service) membershipsFor(ctx context.Context, userIDs []string) (map[string][]PersonMembership, error) {
	rows, err := s.db.Query(ctx,
		`SELECT m.user_id::text, t.id::text, t.name, t.slug, t.suspended_at IS NOT NULL,
		        COALESCE(ARRAY_AGG(r.code ORDER BY r.code) FILTER (WHERE r.code IS NOT NULL), '{}')
		   FROM workspace.memberships m
		   JOIN registry.tenants t ON t.id = m.tenant_id
		   LEFT JOIN workspace.membership_roles mr ON mr.membership_id = m.id
		   LEFT JOIN workspace.roles r ON r.id = mr.role_id AND r.tenant_id = m.tenant_id
		  WHERE m.user_id = ANY($1::uuid[])
		  GROUP BY m.user_id, t.id, t.name, t.slug, t.suspended_at
		  ORDER BY t.name`, userIDs)
	if err != nil {
		return nil, fmt.Errorf("control plane: read the memberships: %w", err)
	}
	defer rows.Close()

	byUser := make(map[string][]PersonMembership, len(userIDs))
	for rows.Next() {
		var userID string
		var membership PersonMembership
		if err := rows.Scan(&userID, &membership.TenantID, &membership.TenantName,
			&membership.TenantSlug, &membership.Suspended, &membership.Roles); err != nil {
			return nil, fmt.Errorf("control plane: read a membership: %w", err)
		}
		byUser[userID] = append(byUser[userID], membership)
	}
	return byUser, rows.Err()
}

// person reads one account, for the "before" of a change.
func (s *Service) person(ctx context.Context, userID string) (Person, error) {
	var found Person
	err := s.db.QueryRow(operator.Scoped(ctx),
		`SELECT id::text, email, name, locked_until, failed_login_attempts
		   FROM registry.users WHERE id = $1::uuid`, userID).
		Scan(&found.ID, &found.Email, &found.Name, &found.LockedUntil, &found.FailedLogins)
	if errors.Is(err, pgx.ErrNoRows) {
		return Person{}, ErrUserNotFound
	}
	if err != nil {
		if operator.IsInvalidUUID(err) {
			return Person{}, ErrUserNotFound
		}
		return Person{}, fmt.Errorf("control plane: read the person: %w", err)
	}
	return found, nil
}

// Unlock clears a login lockout.
//
// The columns this writes are the only two of `users` the console's database
// role may write at all. A handler here that tried to change a password would
// be refused by PostgreSQL, which is a better guarantee than this comment.
func (s *Service) Unlock(ctx context.Context, sess operator.Session, userID, reason string) error {
	before, err := s.person(ctx, userID)
	if err != nil {
		return err
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "user.unlock",
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
		Before:     map[string]any{"locked_until": before.LockedUntil, "failed_logins": before.FailedLogins},
	}, func(ctx context.Context, tx pgx.Tx) error {
		_, err := tx.Exec(ctx,
			`UPDATE registry.users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1::uuid`,
			userID)
		return err
	})
}

// RevokeSessions ends every session somebody holds, everywhere.
//
// What a person needs after leaving themselves signed in on a machine they no
// longer have, and what an operator needs the moment an account is suspected.
// The device grants (a signed-in app's refresh token) end with them: a session
// ended while the phone can mint a new one is not ended.
func (s *Service) RevokeSessions(ctx context.Context, sess operator.Session, userID, reason string) (sessions, grants int64, err error) {
	before, err := s.person(ctx, userID)
	if err != nil {
		return 0, 0, err
	}
	err = s.op.Do(ctx, sess, operator.Change{
		Action:     "user.sessions.revoke",
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
		Before:     map[string]any{"email": before.Email},
	}, func(ctx context.Context, tx pgx.Tx) error {
		sessions, grants, err = endEveryWayIn(ctx, tx, userID)
		return err
	})
	return sessions, grants, err
}

// endEveryWayIn revokes somebody's open sessions and device grants.
func endEveryWayIn(ctx context.Context, tx pgx.Tx, userID string) (sessions, grants int64, err error) {
	tag, err := tx.Exec(ctx,
		`UPDATE workspace.sessions SET revoked_at = NOW()
		  WHERE user_id = $1::uuid AND revoked_at IS NULL AND expires_at > NOW()`, userID)
	if err != nil {
		return 0, 0, fmt.Errorf("end the sessions: %w", err)
	}
	sessions = tag.RowsAffected()
	tag, err = tx.Exec(ctx,
		`UPDATE registry.device_grants SET revoked_at = NOW()
		  WHERE user_id = $1::uuid AND revoked_at IS NULL AND expires_at > NOW()`, userID)
	if err != nil {
		return 0, 0, fmt.Errorf("end the device grants: %w", err)
	}
	return sessions, tag.RowsAffected(), nil
}

// SendCredentialLink invites somebody in, or lets them back in.
//
// One mechanism for both, because they are the same act: prove you hold this
// address, then choose a password. The difference is one word in the audit
// trail and one word in the mail.
//
// The link goes through the platform's existing verification service, which is
// the only mail rail this deployment has. That service's job is to prove an
// address, and proving the address is exactly the precondition for setting a
// password on the account that carries it.
func (s *Service) SendCredentialLink(ctx context.Context, sess operator.Session, userID, tenantID, purpose, reason string) error {
	if purpose != "invite" && purpose != "reset" {
		return operator.Invalid("%q is not something this can send", purpose)
	}
	target, err := s.person(ctx, userID)
	if err != nil {
		return err
	}
	return s.op.Do(ctx, sess, operator.Change{
		Action:     "user.credential." + purpose,
		TargetType: "user",
		TargetID:   userID,
		Reason:     reason,
		After:      map[string]any{"email": target.Email, "purpose": purpose},
	}, func(ctx context.Context, tx pgx.Tx) error {
		return s.issueCredentialGrant(ctx, tx, tenantID, userID, target.Email, purpose, sess.ID)
	})
}

// issueCredentialGrant retires the person's outstanding grants, mails them a
// code (deliverCode) and writes the grant that code redeems. The person types
// their e-mail, the code and a new password at /login/set-password
// (access.HandleCredentialRedeemCode); the grant's own token is never sent
// anywhere now, it only keeps token_hash unique.
func (s *Service) issueCredentialGrant(ctx context.Context, tx pgx.Tx, tenantID, userID, email, purpose, operatorID string) error {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return fmt.Errorf("generate a grant: %w", err)
	}
	token := hex.EncodeToString(buf)

	if _, err := tx.Exec(ctx,
		`UPDATE registry.credential_grants SET redeemed_at = NOW()
		  WHERE user_id = $1::uuid AND redeemed_at IS NULL AND expires_at > NOW()`,
		userID); err != nil {
		return fmt.Errorf("retire the outstanding grants: %w", err)
	}
	verificationID, err := s.deliverCode(ctx, tenantID, email, purpose)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO registry.credential_grants (user_id, purpose, token_hash, issued_by_operator, expires_at, verification_id)
		 VALUES ($1::uuid, $2, $3, $4::uuid, NOW() + $5::interval, $6::uuid)`,
		userID, purpose, secrethash.Hex(token), operatorID, CredentialLinkTTL.String(), verificationID); err != nil {
		return fmt.Errorf("record the grant: %w", err)
	}
	return nil
}

// deliverCode asks the verification service to mail the person a code and
// returns the verification it is checked against.
func (s *Service) deliverCode(ctx context.Context, tenantID, email, purpose string) (string, error) {
	if s.mail == nil || !mailrail.Configured() {
		return "", ErrMailNotConfigured
	}
	sendCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 20*time.Second)
	defer cancel()

	verification, err := s.mail.Send(sendCtx, tenantID, mailrail.Request{
		Email:   email,
		Source:  "control-plane",
		Purpose: purpose,
	})
	if err != nil {
		return "", fmt.Errorf("send the code: %w", err)
	}
	return verification.ID, nil
}

// SetPasswordURL is where somebody with a mailed code chooses their password.
// The code's mail is the verification service's own and cannot carry a link
// here, so the console shows this address to pass on.
func SetPasswordURL() string { return mailrail.PublicOrigin() + "/login/set-password" }

// invite is the first administrator's copy of the above, called by
// CreateTenant once the organisation exists.
// Invite gives somebody their first way in: a credential grant and the mail
// that carries it. Exported because creating an organisation is the other
// thing that has to do it, and doing it twice would mean two kinds of link.
func (s *Service) Invite(ctx context.Context, tenantID, userID, email, tenantName string, sess operator.Session) error {
	tx, err := s.db.Begin(operator.Scoped(ctx))
	if err != nil {
		return fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if err := s.issueCredentialGrant(operator.Scoped(ctx), tx, tenantID, userID, email, "invite", sess.ID); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit: %w", err)
	}
	slog.Info("control plane: invited an organisation's first administrator",
		"tenant_id", tenantID, "tenant", tenantName, "operator_id", sess.ID)
	return nil
}

// UnusablePassword is what an account created by an operator carries until
// somebody sets one. The value itself is security.UnusablePasswordHash, which
// the e-ID and federated sign-in paths share: never shown, never recorded, so
// the only way into the account is the invitation, which is the property that
// keeps an operator from being able to sign in as a customer.
func UnusablePassword() (string, error) {
	hash, err := security.UnusablePasswordHash()
	if err != nil {
		return "", fmt.Errorf("hash the placeholder password: %w", err)
	}
	return hash, nil
}
