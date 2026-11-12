/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth

import (
	"github.com/gerege-systems/nexus/backend/internal/platform/security"
	"golang.org/x/time/rate"
)

// Sign-in and e-ID polling are budgeted separately, because they are different
// things happening at different rates.
//
// Signing in is the endpoint worth guessing against, and starting an e-ID
// session pushes a notification to a real person's phone, so it stays tight.
//
// Polling is neither: it needs a session ID the relying party only ever handed
// to whoever started that session, and it cannot be turned into an attempt at a
// second one. What it does do is repeat — once every eid.PollWindow for as long
// as a citizen takes to reach their phone. Sharing the sign-in budget meant a
// few citizens waiting behind one office or NAT address spent it between them,
// and the next person there could not sign in at all. So this is budgeted by
// how many of them may plausibly be waiting behind a single address at once.
const (
	LoginRatePerMinute = 5
	LoginBurst         = 5
	PollRatePerMinute  = 60
	PollBurst          = 15

	// Starting an e-ID sign-in by QR or App2App is neither guessing nor a push:
	// /auth/eid/start opens an anonymous device-link session that nobody's
	// phone hears about until its own owner scans the code. On the sign-in
	// budget, five a minute per address, a carrier NAT — where a whole city's
	// phones can share one address — ran out at launch and the next citizen
	// got 429 on a QR code. So it has a budget sized for a shared address.
	// Starting by national ID (/auth/eid/start-id) does push to a named
	// person's phone and stays on the sign-in budget with the password.
	EIDStartRatePerMinute = 30
	EIDStartBurst         = 20

	// Redrawing a v3 QR code (/auth/eid/qr) is one request a second per
	// waiting screen and costs an HMAC and two indexed reads — no call to the
	// CA. Sized for ten screens behind one carrier NAT; a refused refresh only
	// keeps the previous code on screen a little longer.
	EIDQRRatePerMinute = 600
	EIDQRBurst         = 120

	// Reading one's own record at the e-ID CA (/profile/eid/*) spends the
	// platform's relying-party credential there, so it is budgeted per
	// address like the other routes that spend a shared credential. A screen
	// asks for five or six resources at once, which the burst covers.
	EIDRecordRatePerMinute = 60
	EIDRecordBurst         = 20

	// The AI budget was here until 2026-08-23. It moved to the app that spends
	// it — now internal/workspace/ai — which asks for the same numbers through
	// nexus.RateLimit, so the deployment-wide bucket is still one bucket.
	//
	// The verification endpoint spends a mailbox credential the whole platform
	// shares, which is why it is budgeted and why it stays here: it is the
	// platform's own route.
	VerifyRatePerMinute = 60
	VerifyBurst         = 20
)

func NewLoginLimiter() *security.IPRateLimiter {
	return security.NewIPRateLimiter(rate.Limit(float64(LoginRatePerMinute)/60.0), LoginBurst)
}

func NewPollLimiter() *security.IPRateLimiter {
	return security.NewIPRateLimiter(rate.Limit(float64(PollRatePerMinute)/60.0), PollBurst)
}

func NewEIDStartLimiter() *security.IPRateLimiter {
	return security.NewIPRateLimiter(rate.Limit(float64(EIDStartRatePerMinute)/60.0), EIDStartBurst)
}

func NewEIDQRLimiter() *security.IPRateLimiter {
	return security.NewIPRateLimiter(rate.Limit(float64(EIDQRRatePerMinute)/60.0), EIDQRBurst)
}

func NewEIDRecordLimiter() *security.IPRateLimiter {
	return security.NewIPRateLimiter(rate.Limit(float64(EIDRecordRatePerMinute)/60.0), EIDRecordBurst)
}
