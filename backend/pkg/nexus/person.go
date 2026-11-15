/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package nexus

import (
	"context"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
)

// PersonApp is a module with routes a person reaches for themselves: a
// person-surface app that serves a citizen their own meter, their own bills,
// rather than an organisation's records.
//
// The platform mounts RegisterPersonRoutes beside RegisterRoutes, with
// personGate in place of the workspace gate. personGate admits a signed-in
// person who has the app installed for themselves, and re-scopes the request
// to that person alone: no workspace, even when the session has one. A member
// of an organisation that runs the app reaches their own data as a citizen,
// never as the organisation. The database is bound the same way — the tenant
// role with no tenant — so only rows keyed on the person are readable.
type PersonApp interface {
	RegisterPersonRoutes(r chi.Router, personGate func(http.Handler) http.Handler)
}

// PersonIdentity is who e-ID proved the signed-in person to be.
type PersonIdentity struct {
	UserID string
	// RegNumber is the registration number e-ID sent, trimmed and upper-case.
	RegNumber string
	// GivenName and Surname are the names e-ID sent, trimmed; empty when it
	// sent none. A module that shows a person by their real name takes it from
	// here, where nobody could have typed it.
	GivenName string
	Surname   string
}

// ErrNoEID is an account that was never proved by e-ID — opened with a
// password, or through a provider that does not name a citizen.
var ErrNoEID = errors.New("nexus: this account has no verified e-ID")

// PersonIdentities answers PersonOf; the platform provides it.
type PersonIdentities interface {
	PersonOf(ctx context.Context) (PersonIdentity, error)
}

// PersonOf returns who e-ID proved the caller to be, or ErrNoEID. It reads the
// caller from ctx and only ever answers for them.
func PersonOf(ctx context.Context) (PersonIdentity, error) {
	p, err := Capability[PersonIdentities]()
	if err != nil {
		return PersonIdentity{}, err
	}
	return p.PersonOf(ctx)
}
