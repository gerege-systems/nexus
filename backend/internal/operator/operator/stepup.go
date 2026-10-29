package operator

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/telemetry"
	"github.com/jackc/pgx/v5"
)

// HandleStepUp re-confirms the second factor for the next few minutes.
func (c *Console) HandleStepUp(w http.ResponseWriter, r *http.Request) {
	sess, ok := SessionFrom(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxLoginBody)
	var req struct {
		Code string `json:"code"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Code == "" {
		httpx.Error(w, http.StatusBadRequest, "your authenticator code is required")
		return
	}

	ctx := Scoped(r.Context())
	acct, found, err := c.lookupAccount(ctx, sess.Email)
	if err != nil {
		slog.Error("control plane: could not read the operator account", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not confirm your code")
		return
	}
	if !found || acct.disabled || acct.locked {
		telemetry.RecordControlPlaneLogin("bad_step_up")
		httpx.Error(w, http.StatusUnauthorized, "that code was not right")
		return
	}
	step, ok := verifyTOTP(acct.totpSecret, req.Code, time.Now())
	if !ok || step <= acct.totpLastStep {
		telemetry.RecordControlPlaneLogin("bad_step_up")
		if c.failStepUp(ctx, sess, acct) {
			ClearSessionCookie(w)
		}
		httpx.Error(w, http.StatusUnauthorized, "that code was not right")
		return
	}

	if err := c.Record(ctx, sess, Change{
		Action:     "operator.step_up",
		TargetType: "operator",
		TargetID:   sess.ID,
	}, func(ctx context.Context, tx pgx.Tx) error {
		if err := spendTOTPStep(ctx, tx, acct.id, step); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx,
			`UPDATE operator.operator_accounts
			    SET failed_login_attempts = 0, updated_at = NOW()
			  WHERE id = $1`,
			acct.id); err != nil {
			return err
		}
		return c.sessions.MarkSteppedUp(ctx, tx, sess.Token)
	}); errors.Is(err, errTOTPStepSpent) {
		telemetry.RecordControlPlaneLogin("bad_step_up")
		if c.failStepUp(ctx, sess, acct) {
			ClearSessionCookie(w)
		}
		httpx.Error(w, http.StatusUnauthorized, "that code was not right")
		return
	} else if err != nil {
		slog.Error("control plane: could not record the step-up", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not confirm your code")
		return
	}

	telemetry.RecordControlPlaneLogin("step_up")
	httpx.JSON(w, http.StatusOK, map[string]any{
		"stepped_up_until": time.Now().Add(StepUpWindow),
	})
}

// failStepUp counts a wrong step-up code against the account and, on the
// maxLoginFailures-th, locks it and ends every session it holds.
//
// Step-up is the one code prompt that sits behind a session rather than in
// front of one, and until this it had no counter: somebody holding a borrowed
// session cookie could guess six-digit codes for as long as the session lived,
// and one hit is every dangerous action in the console. It shares the sign-in's
// counter because it is the same factor on the same account — a guess here and
// a guess at the sign-in are the same guess.
//
// Reports whether the sessions were revoked.
func (c *Console) failStepUp(ctx context.Context, sess Session, acct account) bool {
	revoked := false
	err := c.Record(context.WithoutCancel(ctx), sess, Change{
		Action:     "operator.step_up.denied",
		TargetType: "operator",
		TargetID:   acct.id,
	}, func(ctx context.Context, tx pgx.Tx) error {
		var count int
		if err := tx.QueryRow(ctx,
			`UPDATE operator.operator_accounts
			    SET failed_login_attempts = next.count,
			        locked_until = CASE WHEN next.count >= $2 THEN NOW() + $3::interval END,
			        updated_at = NOW()
			   FROM (
			      SELECT CASE WHEN locked_until IS NOT NULL AND locked_until <= NOW()
			                  THEN 1 ELSE failed_login_attempts + 1 END AS count
			        FROM operator.operator_accounts WHERE id = $1
			   ) AS next
			  WHERE id = $1
			  RETURNING failed_login_attempts`,
			acct.id, maxLoginFailures, loginLockoutWindow.String()).Scan(&count); err != nil {
			return err
		}
		if count < maxLoginFailures {
			return nil
		}
		if _, err := tx.Exec(ctx,
			`UPDATE operator.operator_sessions SET revoked_at = NOW()
			  WHERE operator_id = $1::uuid AND revoked_at IS NULL`, acct.id); err != nil {
			return err
		}
		revoked = true
		return nil
	})
	if err != nil {
		slog.Error("control plane: could not record the failed step-up", "error", err)
		return false
	}
	if revoked {
		slog.Warn("control plane: too many wrong step-up codes; the account is locked and its sessions ended",
			"operator_id", acct.id)
	}
	return revoked
}
