package operator

import (
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/config"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/totp"
)

// The second factor is a time-based one-time password (internal/kernel/totp,
// shared with the workspace's own second factor).
//
// WebAuthn is the better answer and the plan says so. It is not here yet
// because it is a browser ceremony with its own storage, and holding CP-1 for
// it would have delayed the thing every later phase depends on. What matters is
// that the console cannot be reached with a password alone, and TOTP settles
// that today; adding WebAuthn later is another way to satisfy the same
// requireSecondFactor, not a change to anything around it.

// TOTPPeriod is the length of one code, in seconds. Exported so a screen's
// test can produce the code its second factor would.
const TOTPPeriod = totp.Period

// NewTOTPSecret returns a fresh base32 secret and the otpauth:// URI that
// enrols it under this console's name.
func NewTOTPSecret(email string) (secret, uri string, err error) {
	return totp.NewSecret(totpIssuer(), email)
}

// totpIssuer is what shows up beside the code in the authenticator app.
//
// It follows the deployment's own name rather than being written into the
// image, for the same reason config.BrandName exists at all: one image, a
// different .env, a hundred deployments. With the name baked in, every console
// on a host that runs several of these products enrolled under the same string
// — a phone showing four identical "Gerege Nexus Control Plane" entries and no
// way to tell which is which, which is how this was found.
//
// The suffix says which door the code opens: the console's, not a workspace
// person's.
func totpIssuer() string { return config.BrandName() + " Control Plane" }

// VerifyTOTP checks a code against a secret now, and answers which step it
// belonged to.
//
// Exported for the screen that enrols an operator: confirming an authenticator
// is the same check as signing in with it.
func VerifyTOTP(secret, code string) (step int64, ok bool) {
	return totp.Verify(secret, code, time.Now())
}

func verifyTOTP(secret, code string, at time.Time) (step int64, ok bool) {
	return totp.Verify(secret, code, at)
}
