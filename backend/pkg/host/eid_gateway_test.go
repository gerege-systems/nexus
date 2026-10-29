/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package host

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"testing"

	coreeid "github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/eidrp"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/identity/eid"
)

// consoleRP records the callback of a QR start and answers every poll as a
// verified approval whose device signed userChallenge.
type consoleRP struct {
	coreeid.Client
	callback      *string
	userChallenge string
}

func (p consoleRP) QRInitiate(_ context.Context, _, callbackURL, _ string) (*coreeid.StartResult, error) {
	*p.callback = callbackURL
	return &coreeid.StartResult{SessionID: "s1", VerificationCode: "1234"}, nil
}

func (p consoleRP) Session(context.Context, string, int) (*coreeid.SessionResult, error) {
	return &coreeid.SessionResult{State: coreeid.StateComplete, Identity: &coreeid.Identity{
		CivilID: "111949212017", NationalID: "АА90010111", Verified: true, UserChallenge: p.userChallenge,
	}}, nil
}

// The console is on its own hostname, which the CA does not list for this
// relying party; a console on a phone returns through the deployment's
// registered page, marked for the console. A desktop, and every console under
// legacy links, starts without a callback as before.
func TestTheConsoleReturnsThroughTheRegisteredPageUnderV3Links(t *testing.T) {
	t.Setenv("PUBLIC_ORIGIN", "https://nexus.gerege.net")
	for _, tc := range []struct {
		name string
		mode coreeid.DeviceLinkMode
		back operator.EIDReturn
		want string
	}{
		{"legacy phone", coreeid.DeviceLinkLegacy, operator.EIDReturn{SameDevice: true, Browser: "retScheme=googlechromes"}, ""},
		{"v3 desktop", coreeid.DeviceLinkV3, operator.EIDReturn{}, ""},
		{"v3 phone", coreeid.DeviceLinkV3, operator.EIDReturn{SameDevice: true, Browser: "retScheme=googlechromes"},
			"https://nexus.gerege.net/auth/eid/callback?retScheme=googlechromes&to=cp"},
		{"v3 phone, a hint that is not one is dropped", coreeid.DeviceLinkV3, operator.EIDReturn{SameDevice: true, Browser: "next=https://evil.example"},
			"https://nexus.gerege.net/auth/eid/callback?to=cp"},
		{"v3 phone, unknown browser", coreeid.DeviceLinkV3, operator.EIDReturn{SameDevice: true},
			"https://nexus.gerege.net/auth/eid/callback?to=cp"},
	} {
		sent := "unset"
		gw := eidGateway{svc: eid.NewEIDServiceWith(consoleRP{callback: &sent}, coreeid.VerifyEnforce).UseDeviceLinkMode(tc.mode)}
		if _, err := gw.StartQR(context.Background(), tc.back); err != nil {
			t.Fatalf("%s: %v", tc.name, err)
		}
		if sent != tc.want {
			t.Fatalf("%s: the CA was sent %q, want %q", tc.name, sent, tc.want)
		}
	}
}

// The verifier a console return carries is checked against the approval here,
// where the eID client is: a malformed one is ErrInvalidReturn, another
// approval's is ReturnMismatch, the approval's own or none is neither.
func TestTheConsoleGatewayHoldsAReturnToItsApproval(t *testing.T) {
	t.Setenv("GEREGE_CORE_URL", "")
	const verifier = "dGhlLXZlcmlmaWVyLXRoZS1waG9uZS1nZW5lcmF0ZWQt"
	sum := sha256.Sum256([]byte(verifier))
	gw := eidGateway{svc: eid.NewEIDServiceWith(consoleRP{userChallenge: base64.RawURLEncoding.EncodeToString(sum[:])}, coreeid.VerifyEnforce)}
	ctx := context.Background()

	if _, err := gw.Poll(ctx, "s1", "not a verifier!"); !errors.Is(err, operator.ErrInvalidReturn) {
		t.Fatalf("a malformed verifier: %v", err)
	}
	for name, tc := range map[string]struct {
		verifier string
		mismatch bool
	}{
		"none":               {"", false},
		"the approval's own": {verifier, false},
		"another approval's": {"c29tZWJvZHktZWxzZXMtdmVyaWZpZXItZm9yLWFub3RoZXI", true},
	} {
		out, err := gw.Poll(ctx, "s1", tc.verifier)
		if err != nil || !out.Verified || out.ReturnMismatch != tc.mismatch {
			t.Fatalf("%s: %+v %v", name, out, err)
		}
	}
}
