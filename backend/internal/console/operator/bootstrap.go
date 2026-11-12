package operator

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// The first operator cannot be created through the console, because there is
// nobody to sign in and create them. Every platform solves this the same way
// and most solve it badly: a default password, a first-run web page, an
// environment variable that stays in the deployment for ever. Each of those is
// a way in that exists whether or not anybody uses it.
//
// This is the other answer: an account is created by somebody who already holds
// the database credentials, from a command, on the host. It grants no authority
// that the person running it did not already have — DATABASE_URL is the keys to
// the building — and it leaves nothing behind that could be used again.
//
// Two calls rather than one, because enrolment has to be confirmed. Between
// them the account exists and cannot sign in: sign-in refuses an account whose
// second factor was never confirmed (login.go), so an interrupted bootstrap
// leaves a locked door rather than a password-only one.

// ErrOperatorExists is returned when the address is already taken.
var ErrOperatorExists = errors.New("an operator with that address already exists")

// MinPasswordLength is what a console account is held to. Longer than the
// tenant side's, because there are five of these accounts and they are the
// platform.
//
// Exported so the command that asks for the password can say the rule before
// asking rather than after refusing.
const MinPasswordLength = 12

// NewOperator is what the bootstrap command was asked to create.
type NewOperator struct {
	Email    string
	Name     string
	Role     Role
	Password string
	// BreakGlass marks this as the emergency account (§2.4): the one whose
	// password lives in a safe and whose use pages everybody. It grants
	// nothing extra — see migration 00054.
	BreakGlass bool
}

// Enrolment is what the person has to put into their authenticator. It is
// returned once, never stored anywhere but the account's own row, and never
// logged.
type Enrolment struct {
	Secret string
	URI    string
}

// CreateOperator writes the account and its unconfirmed second factor.
//
// It runs on the platform path rather than as the operator role: INSERT on
// operator_accounts is a privilege migration 00049 deliberately withholds from
// the console, so that a flaw in a console handler cannot mint an operator.
// This command is not a console handler — it is the database owner, acting
// deliberately, from a shell.
func CreateOperator(ctx context.Context, db *pgxpool.Pool, params NewOperator) (Operator, Enrolment, error) {
	if err := params.validate(); err != nil {
		return Operator{}, Enrolment{}, err
	}
	secret, uri, err := NewTOTPSecret(params.Email)
	if err != nil {
		return Operator{}, Enrolment{}, err
	}
	operator, err := createOperator(ctx, db, params, secret, nil, "bootstrapped from the command line", "cli")
	if err != nil {
		return Operator{}, Enrolment{}, err
	}
	return operator, Enrolment{Secret: secret, URI: uri}, nil
}

// ErrNotFirst is CreateFirstOperator's refusal: there is an operator already.
var ErrNotFirst = errors.New("this deployment already has an operator")

// CreateFirstOperator is the setup wizard's: the deployment's first operator,
// written with its second factor already confirmed — the code from the
// authenticator is checked against secret before anything is written — and
// only while there is no operator at all.
//
// One transaction, under a lock every caller takes, so of two people finishing
// the wizard at once only the first gets an account; the second is refused
// with ErrNotFirst. The same transaction closes the public site
// (settings.Launched) until the console opens it. The secret came from NewTOTPSecret through the person's own
// browser; it is theirs, and is sealed here like any other.
func CreateFirstOperator(ctx context.Context, db *pgxpool.Pool, params NewOperator, secret, code string) (Operator, error) {
	if err := params.validate(); err != nil {
		return Operator{}, err
	}
	step, ok := VerifyTOTP(secret, code)
	if !ok {
		return Operator{}, Invalid("that code was not right")
	}
	return createOperator(ctx, db, params, secret, &step, "created by the setup wizard", "setup")
}

// validate refuses with Invalid, so a caller can tell a sentence written for
// the person from a failure underneath by its type rather than by its shape.
func (params *NewOperator) validate() error {
	params.Email = strings.ToLower(strings.TrimSpace(params.Email))
	params.Name = strings.TrimSpace(params.Name)
	switch {
	case params.Email == "" || !strings.Contains(params.Email, "@"):
		return Invalid("an e-mail address is required")
	case params.Name == "":
		return Invalid("a name is required")
	case !params.Role.Valid():
		return Invalid("%q is not one of the four operator roles", params.Role)
	case len(params.Password) < MinPasswordLength:
		return Invalid("the password must be at least %d characters", MinPasswordLength)
	}
	return nil
}

// createOperator writes a validated account. confirmedStep, when set, is the
// step of a code already checked against secret: the account is written
// confirmed, and only if it is the deployment's first.
func createOperator(ctx context.Context, db *pgxpool.Pool, params NewOperator, secret string, confirmedStep *int64, reason, ip string) (Operator, error) {
	hash, err := security.HashPassword(params.Password)
	if err != nil {
		return Operator{}, fmt.Errorf("hash the password: %w", err)
	}
	storedSecret, err := SealTOTPSecret(secret)
	if err != nil {
		return Operator{}, err
	}

	tx, err := db.Begin(ctx)
	if err != nil {
		return Operator{}, fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if confirmedStep != nil {
		var exists bool
		if err := tx.QueryRow(ctx,
			`SELECT pg_advisory_xact_lock(hashtext('operator.first')), EXISTS (SELECT 1 FROM operator.operator_accounts)`).
			Scan(nil, &exists); err != nil {
			return Operator{}, fmt.Errorf("check for an operator: %w", err)
		}
		if exists {
			return Operator{}, ErrNotFirst
		}
	}

	var taken bool
	if err := tx.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM operator.operator_accounts WHERE lower(email) = $1)`, params.Email).
		Scan(&taken); err != nil {
		return Operator{}, fmt.Errorf("check for an existing operator: %w", err)
	}
	if taken {
		return Operator{}, ErrOperatorExists
	}

	operator := Operator{Email: params.Email, Name: params.Name, Role: params.Role}
	if err := tx.QueryRow(ctx,
		`INSERT INTO operator.operator_accounts
		        (email, name, role, password_hash, totp_secret, break_glass, totp_confirmed_at, totp_last_step)
		 VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $7::bigint IS NULL THEN NULL ELSE NOW() END, COALESCE($7, 0))
		 RETURNING id::text`,
		params.Email, params.Name, string(params.Role), hash, storedSecret, params.BreakGlass, confirmedStep).
		Scan(&operator.ID); err != nil {
		return Operator{}, fmt.Errorf("create the operator: %w", err)
	}

	// The trail starts with the account's own creation, attributed to itself.
	// There is no other operator to attribute it to, and leaving it unrecorded
	// would make the first row of the audit table an action by somebody who
	// appeared from nowhere.
	if err := recordAudit(ctx, tx, Session{Operator: operator}, Change{
		Action:     "operator.create",
		TargetType: "operator",
		TargetID:   operator.ID,
		Reason:     reason,
		After:      map[string]any{"email": params.Email, "name": params.Name, "role": string(params.Role)},
	}, ip); err != nil {
		return Operator{}, err
	}

	// The wizard's account is a fresh deployment's: the public site stays
	// closed until the console opens it, in the transaction that made the
	// only person who can.
	if confirmedStep != nil {
		if err := settings.NewStore(nil).Set(ctx, tx, settings.Launched, "false", "",
			"closed by the setup wizard until the console launches the site"); err != nil {
			return Operator{}, err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return Operator{}, fmt.Errorf("commit: %w", err)
	}
	if confirmedStep != nil && settings.Default != nil {
		settings.Default.Changed(ctx)
	}
	return operator, nil
}

// None reports whether this deployment has no operator at all.
//
// Asked by the first-run wizard's door; CreateFirstOperator asks again, under
// a lock, in the transaction that writes the account.
func None(ctx context.Context, db *pgxpool.Pool) (bool, error) {
	var exists bool
	if err := db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM operator.operator_accounts)`).Scan(&exists); err != nil {
		return false, fmt.Errorf("count operators: %w", err)
	}
	return !exists, nil
}

// PendingEnrolment finds an account whose authenticator was never confirmed.
//
// It exists because the bootstrap command's own error message promises it: an
// interrupted enrolment leaves an account that cannot sign in and whose
// address is taken, and "run the command again" has to mean something.
func PendingEnrolment(ctx context.Context, db *pgxpool.Pool, email string) (string, error) {
	var id string
	err := db.QueryRow(ctx,
		`SELECT id::text FROM operator.operator_accounts
		  WHERE lower(email) = lower($1) AND totp_confirmed_at IS NULL`, email).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", errors.New("no such operator is waiting to confirm an authenticator")
	}
	if err != nil {
		return "", fmt.Errorf("look for the operator: %w", err)
	}
	return id, nil
}

// ConfirmSecondFactor completes enrolment by checking a code the authenticator
// has just produced.
//
// Asking for the code rather than trusting that the QR was scanned is the whole
// value of this step: it proves the secret arrived intact, on a device the
// person is holding, before the account becomes usable. An enrolment that was
// mistyped is discovered here rather than the first time somebody needs to sign
// in urgently.
func ConfirmSecondFactor(ctx context.Context, db *pgxpool.Pool, operatorID, code string) error {
	var stored string
	var confirmed, locked bool
	err := db.QueryRow(ctx,
		`SELECT totp_secret, totp_confirmed_at IS NOT NULL, COALESCE(locked_until > NOW(), false)
		   FROM operator.operator_accounts WHERE id = $1::uuid`,
		operatorID).Scan(&stored, &confirmed, &locked)
	if errors.Is(err, pgx.ErrNoRows) {
		return errors.New("no such operator")
	}
	if err != nil {
		return fmt.Errorf("read the operator: %w", err)
	}
	secret, _, err := OpenTOTPSecret(stored)
	if err != nil {
		return err
	}
	if confirmed {
		return errors.New("this operator's authenticator is already confirmed")
	}

	// The wizard is reachable by anybody holding the setup token, and a
	// six-digit code falls to guessing without a limit: the sign-in lockout
	// applies here too.
	if locked {
		return errors.New("too many wrong codes; wait fifteen minutes and try again")
	}
	step, ok := verifyTOTP(secret, code, time.Now())
	if !ok {
		if err := countFailure(ctx, db, operatorID); err != nil {
			return fmt.Errorf("count the failed confirmation: %w", err)
		}
		return errors.New("that code was not right")
	}
	if _, err := db.Exec(ctx,
		`UPDATE operator.operator_accounts
		    SET totp_confirmed_at = NOW(), totp_last_step = $2, updated_at = NOW(),
		        failed_login_attempts = 0, locked_until = NULL
		  WHERE id = $1::uuid`, operatorID, step); err != nil {
		return fmt.Errorf("confirm the second factor: %w", err)
	}
	return nil
}
