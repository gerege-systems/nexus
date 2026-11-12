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

// OrganisationChildrenLimit caps OrganisationGroup.Children: one query with no
// paging. A result of exactly this length may have been cut, and a screen
// should say so rather than present it as the whole group.
const OrganisationChildrenLimit = 500

// GroupOrganisation is the organisation at the other end of a parent link, and
// deliberately nothing else of it: no slug, no legal name, no registration
// number, nothing from its profile.
type GroupOrganisation struct {
	ID string `json:"id"`
	// Name is the display name (the one the workspace switcher shows), not the
	// legal name.
	Name string `json:"name"`
	// Kind is "organisation" or "personal". Children fills it; Parent leaves it
	// empty.
	Kind string `json:"kind,omitempty"`
}

// OrganisationGroup reads the link between a group organisation and the
// organisations that belong to it, so a distribution can treat a parent
// organisation and its child organisations as a group.
//
// A separate capability rather than two more methods on Organisations, so that
// a distribution that implements Organisations keeps compiling.
//
// The link has two sides and is one only when both have spoken (migration
// 00208). A child organisation's administrator names the parent on the child's
// profile; that is a claim. An administrator of the parent confirms it,
// declines it, or later removes it. Both methods answer for confirmed links
// only: a claim nobody at the parent has confirmed is not a parent and not a
// child here, and changing the parent on the child's profile makes the link a
// claim again.
//
// An app cannot read the link itself. Each profile is its own organisation's
// row: from the parent, "who names me" matches nothing, and from a child the
// parent's name is somebody else's. Both answers come from the platform, which
// checks who is asking first — from the session in ctx, never from an argument:
//
//   - the id passed must be the organisation ctx is acting in. Any other id
//     is ErrForbidden, a context with no organisation is ErrWorkspaceMissing;
//   - Children also requires the caller to be an active member of it. No
//     caller in ctx (a background job, an API key) or a deactivated
//     membership is ErrForbidden.
//
// So an organisation learns its own parent and its own direct children, and
// nothing else: not its siblings, not its parent's parent, not its children's
// children, and nothing about an organisation it is not acting in. That is the
// reach of an organisation's administrator on this platform — their own
// organisation and its direct child organisations.
//
// The link is a fact about two organisations and not a grant. A parent's
// administrator has no membership, role, permission or row inside a child
// because of it; a module that wants a group view asks the child for it the
// way it asks any organisation.
type OrganisationGroup interface {
	// Parent is the organisation that has confirmed workspaceID as one of its
	// own: its id and display name only. False when there is none — and also
	// while the claim is unconfirmed, and when the parent is suspended or
	// scheduled for deletion, so that which of these it is does not leave the
	// parent.
	Parent(ctx context.Context, workspaceID string) (GroupOrganisation, bool, error)

	// Children is the organisations parentWorkspaceID has confirmed as its
	// own: id, display name and kind, ordered by name and then id, at most
	// OrganisationChildrenLimit of them. Direct children only, never theirs.
	//
	// A child that is suspended or scheduled for deletion is left out, the
	// same as it is from every other list of organisations: a group view
	// should not offer somewhere nobody can act. One that only keeps its door
	// shut to citizens (join policy "closed") is a working organisation and is
	// listed.
	Children(ctx context.Context, parentWorkspaceID string) ([]GroupOrganisation, error)
}

// OrgGroup returns the organisation-group lookup this deployment provides.
func OrgGroup() (OrganisationGroup, error) { return Capability[OrganisationGroup]() }
