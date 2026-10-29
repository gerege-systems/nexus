package operator

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/security"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/telemetry"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Signing in to the console needs two things that are not one thing: something
// known and something held. Neither alone opens it, and the failure of either
// is answered identically, so that an attacker learns nothing about which half
// they got right — or whether the account exists.
const (
	maxLoginBody = 4 << 10
	// maxLoginFailures is lower than the tenant side's five-in-fifteen because
	// the population is different: a handful of operators who know their
	// passwords, not thousands of people with a shared computer.
	maxLoginFailures   = 5
	loginLockoutWindow = 15 * time.Minute
)

// dummyPasswordHash gives a bcrypt comparison to run when the account does not
// exist, so that "no such operator" takes the same time as "wrong password".
// Without it the response time answers a question the response body will not.
var dummyPasswordHash = func() string {
	hash, err := security.HashPassword("control-plane-missing-account-placeholder")
	if err != nil {
		panic(err)
	}
	return hash
}()

// account is one row of operator_accounts, as sign-in needs it.
type account struct {
	id            string
	email         string
	name          string
	role          Role
	passwordHash  string
	totpSecret    string
	totpConfirmed bool
	totpLastStep  int64
	locked        bool
	disabled      bool
	// breakGlass marks the emergency account. It grants nothing; it is the
	// difference between a quiet sign-in and a loud one (migration 00054).
	breakGlass bool
	// eidLinked says whether the QR door exists for this account (eid.go).
	eidLinked bool
}

// HandleLogin signs an operator in.
//
// The order of the checks is deliberate: the password is verified before the
// code, and a wrong password never says whether the code would have been right.
func (c *Console) HandleLogin(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxLoginBody)
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
		Code     string `json:"code"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Email == "" || req.Password == "" {
		httpx.Error(w, http.StatusBadRequest, "e-mail and password are required")
		return
	}

	ctx := Scoped(r.Context())
	acct, found, err := c.lookupAccount(ctx, req.Email)
	if err != nil {
		slog.Error("control plane: could not read the operator account", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign you in")
		return
	}

	if !found {
		// The comparison is run and discarded. See dummyPasswordHash.
		security.CheckPasswordHash(req.Password, dummyPasswordHash)
		c.denyLogin(ctx, w, "unknown", acct, false)
		return
	}
	if acct.disabled {
		security.CheckPasswordHash(req.Password, dummyPasswordHash)
		c.denyLogin(ctx, w, "disabled", acct, true)
		return
	}
	if acct.locked {
		security.CheckPasswordHash(req.Password, dummyPasswordHash)
		// No failure is counted here: a live lockout that every further attempt
		// extended would let somebody who knows an operator's address keep that
		// operator locked out for as long as they cared to keep typing.
		c.denyLogin(ctx, w, "locked", acct, true)
		return
	}
	if !security.CheckPasswordHash(req.Password, acct.passwordHash) {
		c.failLogin(ctx, w, "bad_password", acct)
		return
	}

	// An account with no confirmed authenticator cannot sign in at all. That
	// is not a state the bootstrap command leaves behind — it enrols the
	// second factor as it creates the account — and it exists here so that a
	// row inserted by hand, without one, is a row nobody can use rather than a
	// password-only way in.
	if !acct.totpConfirmed || acct.totpSecret == "" {
		slog.Warn("control plane: an operator account has no second factor",
			"operator_id", acct.id, "email", acct.email)
		c.denyLogin(ctx, w, "no_second_factor", acct, true)
		return
	}

	step, ok := verifyTOTP(acct.totpSecret, req.Code, time.Now())
	if !ok || step <= acct.totpLastStep {
		// step <= last is a code that has already been used. It is answered as
		// a wrong code, because to the person typing it that is what it is.
		c.failLogin(ctx, w, "bad_code", acct)
		return
	}

	sess, token, expiresAt, err := c.beginSession(ctx, r, acct, "password", true, func(ctx context.Context, tx pgx.Tx) error {
		if err := spendTOTPStep(ctx, tx, acct.id, step); err != nil {
			return err
		}
		// The password has just been proved, so this is the one moment its
		// stored hash can be brought up to date without asking for a new one.
		// Inside the transaction that already writes this row: an operator
		// sign-in is rare enough that a second statement costs nothing, and a
		// rehash that half-committed would be worse than none.
		if !security.NeedsRehash(acct.passwordHash) {
			return nil
		}
		fresh, err := security.HashPassword(req.Password)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx,
			`UPDATE operator.operator_accounts SET password_hash = $2
			  WHERE id = $1 AND password_hash = $3`, acct.id, fresh, acct.passwordHash)
		return err
	})
	if errors.Is(err, errTOTPStepSpent) {
		// Another request spent this code between our read and our write.
		// To the person typing it, that is a wrong code.
		c.failLogin(ctx, w, "bad_code", acct)
		return
	}
	if err != nil {
		slog.Error("control plane: could not complete the sign-in", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign you in")
		return
	}
	telemetry.RecordControlPlaneLogin("success")
	SetSessionCookie(w, token, expiresAt)
	httpx.JSON(w, http.StatusOK, map[string]any{
		"operator":   sess.Operator,
		"expires_at": expiresAt,
	})
}

// beginSession opens a session for an account whose factors have been proved
// and records how: the audit row carries the method, and the break-glass
// account is loud whichever door it came through. extra runs inside the same
// transaction, for what only one door needs to write. steppedUp starts the
// session with the second factor fresh — only a door that has just checked the
// authenticator code may say so.
func (c *Console) beginSession(ctx context.Context, r *http.Request, acct account, method string,
	steppedUp bool, extra func(context.Context, pgx.Tx) error) (Session, string, time.Time, error) {
	sess := Session{Operator: Operator{ID: acct.id, Email: acct.email, Name: acct.name, Role: acct.role, EIDLinked: acct.eidLinked}}
	var (
		token     string
		expiresAt time.Time
	)
	action := "operator.session.begin"
	if acct.breakGlass {
		action = "operator.session.break_glass"
	}
	err := c.Record(ctx, sess, Change{
		Action:     action,
		TargetType: "operator",
		TargetID:   acct.id,
		After:      map[string]any{"role": string(acct.role), "method": method},
	}, func(ctx context.Context, tx pgx.Tx) error {
		if _, err := tx.Exec(ctx,
			`UPDATE operator.operator_accounts
			    SET failed_login_attempts = 0, locked_until = NULL,
			        last_login_at = NOW(), updated_at = NOW()
			  WHERE id = $1`, acct.id); err != nil {
			return err
		}
		if extra != nil {
			if err := extra(ctx, tx); err != nil {
				return err
			}
		}
		var err error
		token, expiresAt, err = c.sessions.create(ctx, tx, acct.id, r.UserAgent(), clientIPFrom(ctx), steppedUp)
		return err
	})
	if err != nil {
		return Session{}, "", time.Time{}, err
	}
	if acct.breakGlass {
		// The whole point of the account. ERROR rather than WARN so it stands
		// out in Loki at a glance; a metric of its own so the alert rule can
		// page somebody; and the log line names who, from where, so the first
		// question after the page — "was that us?" — is already answered.
		slog.Error("BREAK GLASS: the emergency operator account was used",
			"operator_email", acct.email, "ip", clientIPFrom(ctx), "method", method)
		telemetry.RecordControlPlaneLogin("break_glass")
	}
	return sess, token, expiresAt, nil
}

// errTOTPStepSpent is a code whose step another request recorded first.
var errTOTPStepSpent = errors.New("control plane: the authenticator code has already been used")

// spendTOTPStep records step as the account's last used step, and refuses when
// that step (or a later one) is already recorded.
//
// The handlers compare the step with the one they read before the transaction,
// and that comparison alone is a race: two requests carrying the same code both
// read the old high-water mark, both pass, and both open a session. The
// condition in the UPDATE is what makes one code one session — the second
// writer waits on the row lock, re-reads the row the first one committed, and
// matches nothing.
func spendTOTPStep(ctx context.Context, tx pgx.Tx, accountID string, step int64) error {
	tag, err := tx.Exec(ctx,
		`UPDATE operator.operator_accounts SET totp_last_step = $2
		  WHERE id = $1 AND totp_last_step < $2`, accountID, step)
	if err != nil {
		return err
	}
	if tag.RowsAffected() != 1 {
		return errTOTPStepSpent
	}
	return nil
}

// lookupAccount finds an operator by address, case-insensitively.
func (c *Console) lookupAccount(ctx context.Context, email string) (account, bool, error) {
	return c.lookupAccountWhere(ctx, `lower(email) = lower($1)`, email)
}

// lookupAccountWhere reads one account by a single-parameter predicate.
func (c *Console) lookupAccountWhere(ctx context.Context, where string, arg any) (account, bool, error) {
	var acct account
	var role string
	err := c.db.QueryRow(ctx,
		`SELECT id::text, email, name, role, password_hash, totp_secret,
		        totp_confirmed_at IS NOT NULL, totp_last_step,
		        (locked_until IS NOT NULL AND locked_until > NOW()),
		        disabled_at IS NOT NULL, break_glass, eid_person_etsi IS NOT NULL
		   FROM operator.operator_accounts
		  WHERE `+where, arg).
		Scan(&acct.id, &acct.email, &acct.name, &role, &acct.passwordHash, &acct.totpSecret,
			&acct.totpConfirmed, &acct.totpLastStep, &acct.locked, &acct.disabled, &acct.breakGlass, &acct.eidLinked)
	if errors.Is(err, pgx.ErrNoRows) {
		return account{}, false, nil
	}
	if err != nil {
		return account{}, false, err
	}
	acct.role = Role(role)
	secret, legacy, err := OpenTOTPSecret(acct.totpSecret)
	if err != nil {
		return account{}, false, err
	}
	if legacy {
		resealLegacyTOTP(ctx, c.db, acct.id, secret)
	}
	acct.totpSecret = secret
	return acct, true, nil
}

// failLogin counts a failed attempt, locks the account if it was the last one
// allowed, and answers.
func (c *Console) failLogin(ctx context.Context, w http.ResponseWriter, result string, acct account) {
	// One statement, so that two attempts arriving together cannot both read
	// the same count and write the same number back. A lockout that has run its
	// course starts counting from one rather than continuing — the tenant side
	// explains the reasoning at length in auth_handlers.go, and it is the same
	// reasoning: otherwise one lockout makes every later single mistake lock
	// the account again.
	if err := countFailure(ctx, c.db, acct.id); err != nil {
		slog.Error("control plane: could not record the failed sign-in", "error", err)
	}
	c.denyLogin(ctx, w, result, acct, true)
}

// countFailure counts one failed attempt against an account and locks it once
// the attempts reach maxLoginFailures. Shared by sign-in and by confirming an
// enrolment, which guesses the same six digits.
func countFailure(ctx context.Context, db *pgxpool.Pool, accountID string) error {
	_, err := db.Exec(ctx,
		`UPDATE operator.operator_accounts
		    SET failed_login_attempts = next.count,
		        locked_until = CASE WHEN next.count >= $2 THEN NOW() + $3::interval END,
		        updated_at = NOW()
		   FROM (
		      SELECT CASE WHEN locked_until IS NOT NULL AND locked_until <= NOW()
		                  THEN 1 ELSE failed_login_attempts + 1 END AS count
		        FROM operator.operator_accounts WHERE id = $1
		   ) AS next
		  WHERE id = $1`,
		accountID, maxLoginFailures, loginLockoutWindow.String())
	return err
}

// denyLogin answers a refused sign-in and leaves a trail.
//
// Every refusal is the same status, the same body and — as far as anything
// outside can tell — the same shape. What differs is what is recorded: the
// metric carries the reason, so a wave of wrong codes against one account looks
// different in Grafana from a wave of unknown addresses, without either being
// visible to whoever is causing it.
//
// The audit row is written for a known account only; there is no operator to
// attribute an unknown address to, and an audit table that accepts rows for
// accounts that do not exist is one an attacker can write to.
func (c *Console) denyLogin(ctx context.Context, w http.ResponseWriter, result string, acct account, known bool) {
	telemetry.RecordControlPlaneLogin(result)
	if known {
		sess := Session{Operator: Operator{ID: acct.id, Email: acct.email, Name: acct.name, Role: acct.role}}
		// The caller may have hung up; the record of their attempt outlives
		// that, the way the tenant side's audit writes do.
		if err := c.Record(context.WithoutCancel(ctx), sess, Change{
			Action:     "operator.session.denied",
			TargetType: "operator",
			TargetID:   acct.id,
			After:      map[string]any{"result": result},
		}, nil); err != nil {
			slog.Warn("control plane: could not record a refused sign-in", "error", err)
		}
	}
	httpx.Error(w, http.StatusUnauthorized, "the e-mail address, password or code was not right")
}

// HandleLogout ends the session the request arrived with.
func (c *Console) HandleLogout(w http.ResponseWriter, r *http.Request) {
	sess, ok := SessionFrom(r.Context())
	if !ok {
		ClearSessionCookie(w)
		httpx.JSON(w, http.StatusOK, map[string]string{"status": "signed out"})
		return
	}

	if err := c.Record(r.Context(), sess, Change{
		Action:     "operator.session.end",
		TargetType: "operator",
		TargetID:   sess.ID,
	}, func(ctx context.Context, tx pgx.Tx) error {
		return c.sessions.Revoke(ctx, tx, sess.Token)
	}); err != nil {
		slog.Error("control plane: could not sign the operator out", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not sign you out")
		return
	}

	ClearSessionCookie(w)
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "signed out"})
}

// HandleMe answers who the caller is, which is what the console's shell asks on
// every page load to decide whether to show itself or the sign-in screen.
func (c *Console) HandleMe(w http.ResponseWriter, r *http.Request) {
	sess, ok := SessionFrom(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"operator":   sess.Operator,
		"expires_at": sess.ExpiresAt,
		"stepped_up": sess.SteppedUp(time.Now()),
	})
}
