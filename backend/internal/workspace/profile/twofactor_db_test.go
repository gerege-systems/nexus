/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package profile

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/security"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/totp"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/auth"
	pqtotp "github.com/pquerna/otp/totp"
)

// Enrol, confirm with a code, read the recovery codes once, switch off with a
// code — and the session alone, or a stale one, is not enough for any of it.
func TestASecondFactorIsEnrolledConfirmedAndSwitchedOff(t *testing.T) {
	t.Setenv(security.EncryptionKeyEnv, "a key long enough for the second-factor test")
	security.ResetEncryptionKeyForTest()
	t.Cleanup(security.ResetEncryptionKeyForTest)
	f := newProfileFixture(t)
	ctx := context.Background()

	stale, _, err := f.sessions.Create(ctx, f.userID, f.tenantID, "password", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.pool.Exec(ctx,
		`UPDATE workspace.sessions SET created_at = NOW() - interval '1 hour'
		  WHERE token_hash = $1`, auth.HashSessionToken(stale)); err != nil {
		t.Fatal(err)
	}
	f.refusedForFreshSignIn(t, f.doWithSession(t, stale, http.MethodPost, "/api/v1/profile/2fa/setup", `{}`),
		"a second factor from an hour-old session")

	fresh, _, err := f.sessions.Create(ctx, f.userID, f.tenantID, "password", "test-agent", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	res := f.doWithSession(t, fresh, http.MethodPost, "/api/v1/profile/2fa/setup", `{}`)
	if res.Code != http.StatusOK {
		t.Fatalf("setup: %d %s", res.Code, res.Body.String())
	}
	var setup struct {
		Secret string `json:"secret"`
		URI    string `json:"otpauth_uri"`
	}
	if err := json.Unmarshal(res.Body.Bytes(), &setup); err != nil || setup.Secret == "" || setup.URI == "" {
		t.Fatalf("setup answer: %s", res.Body.String())
	}

	if res := f.doWithSession(t, fresh, http.MethodPost, "/api/v1/profile/2fa/confirm", `{"code":"000000"}`); res.Code != http.StatusUnauthorized {
		t.Fatalf("a wrong first code confirmed the factor: %d", res.Code)
	}
	code, err := pqtotp.GenerateCode(setup.Secret, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	res = f.doWithSession(t, fresh, http.MethodPost, "/api/v1/profile/2fa/confirm", `{"code":"`+code+`"}`)
	if res.Code != http.StatusOK {
		t.Fatalf("confirm: %d %s", res.Code, res.Body.String())
	}
	var confirmed struct {
		RecoveryCodes []string `json:"recovery_codes"`
	}
	if err := json.Unmarshal(res.Body.Bytes(), &confirmed); err != nil || len(confirmed.RecoveryCodes) != 10 {
		t.Fatalf("confirm answer: %s", res.Body.String())
	}

	// The secret at rest is not the one handed out.
	var stored string
	if err := f.pool.QueryRow(ctx, `SELECT secret FROM registry.user_totp WHERE user_id = $1`, f.userID).Scan(&stored); err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(stored, totp.SealedPrefix) || strings.Contains(stored, setup.Secret) {
		t.Fatalf("the TOTP secret is stored in the clear: %q", stored)
	}

	// A second setup does not replace a confirmed factor.
	if res := f.doWithSession(t, fresh, http.MethodPost, "/api/v1/profile/2fa/setup", `{}`); res.Code != http.StatusConflict {
		t.Fatalf("setup over a confirmed factor: %d", res.Code)
	}

	// The code that confirmed it is spent, so it cannot switch it off.
	if res := f.doWithSession(t, fresh, http.MethodPost, "/api/v1/profile/2fa/disable", `{"code":"`+code+`"}`); res.Code != http.StatusUnauthorized {
		t.Fatalf("a spent code switched the factor off: %d", res.Code)
	}
	res = f.doWithSession(t, fresh, http.MethodPost, "/api/v1/profile/2fa/disable",
		`{"code":"`+confirmed.RecoveryCodes[0]+`"}`)
	if res.Code != http.StatusOK {
		t.Fatalf("disable with a recovery code: %d %s", res.Code, res.Body.String())
	}
	var left int
	if err := f.pool.QueryRow(ctx,
		`SELECT (SELECT count(*) FROM registry.user_totp WHERE user_id = $1)
		      + (SELECT count(*) FROM registry.user_recovery_codes WHERE user_id = $1)`, f.userID).Scan(&left); err != nil {
		t.Fatal(err)
	}
	if left != 0 {
		t.Fatalf("%d rows of the second factor survived switching it off", left)
	}
}
