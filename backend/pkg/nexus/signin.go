/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package nexus

import "net/http"

// Sign-in buttons a distribution brings itself.
//
// The core offers Google, Apple, Facebook, X, GitHub and the SSO_PEERS buttons
// on its own. A distribution that wants those to be its own — another
// provider, another scope, a profile it reads further — names its buttons in
// host.Options.SignInButtons, and from then on the core offers those instead
// of every one of its own. The distribution runs the provider's flow (OAuth,
// OIDC, anything) on its own routes and hands the account it proved to
// FederatedSignIn.
//
// What stays the core's is what decides who somebody is: a first sign-in
// waits on e-ID, a link goes only to the session that asked, an identity is
// never moved off somebody else's account, and the session, its cookie and
// the audit line are written here. A distribution cannot loosen any of that,
// because it never holds the pieces.

// SignInButton is one button on the sign-in screen.
type SignInButton struct {
	// Key names the button: the screen's key, the audit line's method and the
	// login counter's label. Lower-case letters, digits and '-'.
	Key string
	// Name is what the screen and the e-ID binding screen call the provider.
	Name string
	// Issuer is what the identity is stored under (registry.user_sso_identities).
	// Keep the core's for a provider it offered before — "https://accounts.google.com",
	// "https://appleid.apple.com", "facebook", "x", "github" — or every account
	// linked to it is a stranger again.
	Issuer string
	// StartURL is where the button goes; ?next=<path> is appended.
	StartURL string
	// Enabled is asked on every request; nil is always on.
	Enabled func() bool
	// Hidden is a way in with no button: the distribution starts it itself,
	// from somewhere the person already is (a chat that proved who wrote to
	// it, a device it paired). It is not on the screen and does not take the
	// core's buttons away; StartURL may be empty. The rest is any button's: a
	// first sign-in waits on e-ID, then the identity alone opens a session.
	Hidden bool
}

// FederatedIdentity is an account at a provider, as the provider proved it.
type FederatedIdentity struct {
	// Subject is the provider's id for the account. It, with the button's
	// Issuer, is the only key an account is found by — never the address.
	Subject string
	Name    string
	// Email is kept only when EmailVerified.
	Email         string
	EmailVerified bool
	// Claims is what the provider said, shown to the person on their profile.
	Claims map[string]any
}

// FederatedSignIn finishes what a distribution's button started. Each method
// writes the whole answer — a redirect to the shell — so the handler that
// calls it returns right after.
type FederatedSignIn interface {
	// Allowed is false on a deployment that federates (SSO_CLIENT_ISSUER): its
	// own ways in are closed, the distribution's buttons with them.
	Allowed() bool
	// SignIn opens a session for the account that holds id, or parks id and
	// sends the person to prove themselves with e-ID once. next is a path in
	// the shell.
	SignIn(w http.ResponseWriter, r *http.Request, key string, id FederatedIdentity, next string)
	// CanLink is whether r's session may add a provider: empty when it may,
	// otherwise the reason to hand Fail(link: true).
	CanLink(r *http.Request) (reason string)
	// Link adds id to the account r's session is in.
	Link(w http.ResponseWriter, r *http.Request, key string, id FederatedIdentity, next string)
	// Fail sends the person back with a reason the shell renders: to the
	// sign-in screen, or for a link to their profile.
	Fail(w http.ResponseWriter, r *http.Request, key, reason string, link bool)
}

// SignIns is the core's FederatedSignIn.
func SignIns() (FederatedSignIn, error) { return Capability[FederatedSignIn]() }
