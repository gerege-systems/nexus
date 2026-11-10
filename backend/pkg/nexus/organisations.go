/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package nexus

import (
	"context"
	"errors"
)

// ErrListedOrganisationNotFound is what Organisations returns for an id or slug that
// is not a listed organisation. Unlisted and nonexistent look the same on purpose.
var ErrListedOrganisationNotFound = errors.New("nexus: no such listed organisation")

// Organisation is a listed organisation as an app names it.
type Organisation struct{ ID, Slug, Name string }

// Organisations finds the organisations the platform lists publicly, so an app
// can offer one as somewhere to send something. Unlike the join directory it
// does not leave out those the caller already belongs to.
type Organisations interface {
	// Find is the listed organisation with this slug: an organisation (not a home),
	// not suspended, not being deleted, not a sandbox, join policy not "closed".
	Find(ctx context.Context, slug string) (Organisation, error) // ErrListedOrganisationNotFound otherwise
	// Search is up to limit (1..50) listed organisations whose name or slug matches q.
	Search(ctx context.Context, q string, limit int) ([]Organisation, error)
	// ByID is the same listed organisation by id, for a name shown later.
	ByID(ctx context.Context, id string) (Organisation, error)
}

// Orgs returns the organisation lookup this deployment provides.
func Orgs() (Organisations, error) { return Capability[Organisations]() }
