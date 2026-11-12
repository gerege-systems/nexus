/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The link between a group organisation and the organisations that belong to it.
 *
 * It has two ends and each is written by its own side (migration 00208). The
 * organisation below names its parent — a claim, on its own profile. The
 * organisation above confirms the claim, declines it or later removes the link.
 * Until it is confirmed nobody but the two of them is shown it.
 *
 * One rule decides who may do which, and it is the whole of the authority here:
 * an organisation's administrator manages their own organisation and its direct
 * child organisations — never the parent, a sibling, a grandchild or anybody
 * else. So the claim is the child's administrator's, and everything about a
 * child's link is the administrator's of the organisation that child's row
 * names, and of nobody above that one.
 *
 * "Manages" is the link and nothing more. Confirming a child gives the parent's
 * administrator no membership, role, permission or row inside it.
 *
 * Every write is a SECURITY DEFINER function that checks its caller itself.
 * The child's profile row belongs to the child, so under tenant_isolation a
 * session of the parent cannot see it, let alone write it; and the session of
 * the child, which can write it, must not be able to confirm its own claim.
 * The functions are handed the organisation and the person from the session,
 * never from the request, and they do not take that on trust: called from a
 * session-bound role they refuse unless the organisation acting is
 * app.current_tenant and the person is app.current_user. The link's columns
 * are not the tenant role's to write directly at all.
 *
 * Somebody who administers both organisations may claim and confirm alone:
 * they speak for both. They do it from two sessions, one in each.
 *
 * Each act is on both trails: the side that acted records it as itself, and
 * the other side's trail is told what was done to its link — without naming
 * the person, who need not be anybody the other organisation has.
 */

package profile

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// The two SQLSTATEs the link functions refuse with.
const (
	sqlstateInsufficientPrivilege = "42501"
	sqlstateInvalidParameter      = "22023"
)

// What a refused claim is answered with. The second is deliberately the same
// whether the organisation named does not exist or the caller simply does not
// belong to it: which of the two it is would itself be an answer about
// somebody else's organisation.
const (
	errParentItself   = "an organisation cannot be a subsidiary of itself"
	errParentStranger = "you can only record an organisation you belong to as the parent"
	errParentLoop     = "that organisation is already below this one; the two would report to each other"
	errParentDepth    = "that organisation is too many levels below another one to be a parent"
	// One sentence for "not an administrator here" and "not a direct child of
	// this organisation", for the same reason.
	errNotADirectChild = "forbidden: an organisation's administrator manages only its own direct child organisations"
)

// parentClaim is the parent an administrator sent with the organisation's
// profile: an organisation's id, or none to withdraw the claim.
type parentClaim struct {
	parentID string
	actorID  string
	// changed is what workspace.claim_parent_link reported: sending what is
	// already recorded changes nothing and is not an act to audit.
	changed bool
	// previousID is the parent the claim named before, empty for none: the
	// organisation whose trail hears that the claim on it was withdrawn.
	previousID string
}

// newParentClaim refuses what can be refused without the database.
//
// An operator acting as the administrator is one of those refusals. A link
// between two organisations outlives the thirty minutes, and it is a statement
// made in the organisation's name to another organisation.
func newParentClaim(w http.ResponseWriter, r *http.Request, parentID string) (*parentClaim, bool) {
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return nil, false
	}
	if claims.Impersonated {
		httpx.Error(w, http.StatusForbidden, auth.ErrImpersonated.Error())
		return nil, false
	}
	if parentID != "" {
		parsed, err := uuid.Parse(parentID)
		if err != nil {
			httpx.Error(w, http.StatusBadRequest, errParentStranger)
			return nil, false
		}
		parentID = parsed.String()
	}
	return &parentClaim{parentID: parentID, actorID: claims.UserID}, true
}

// record writes the claim inside the profile's transaction, and answers the
// caller itself when it is refused. The function is where the rules are: the
// caller administers this organisation, the parent is not itself, the caller
// is an active member of the parent, and the link would close no loop.
func (c *parentClaim) record(w http.ResponseWriter, r *http.Request, tx pgx.Tx, tenantID string) bool {
	var parent *string
	if c.parentID != "" {
		parent = &c.parentID
	}
	var previous *string
	err := tx.QueryRow(r.Context(),
		`SELECT changed, previous_parent::text FROM workspace.claim_parent_link($1::uuid, $2::uuid, $3::uuid)`,
		tenantID, parent, c.actorID).Scan(&c.changed, &previous)
	if err == nil {
		if previous != nil {
			c.previousID = *previous
		}
		return true
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch {
		case refusedByFunction(pgErr):
			httpx.Error(w, http.StatusForbidden, "forbidden: tenant administrator role required")
			return false
		case pgErr.Code == sqlstateInvalidParameter && pgErr.Message == "self":
			httpx.Error(w, http.StatusBadRequest, errParentItself)
			return false
		case pgErr.Code == sqlstateInvalidParameter && pgErr.Message == "stranger":
			httpx.Error(w, http.StatusBadRequest, errParentStranger)
			return false
		case pgErr.Code == sqlstateInvalidParameter && pgErr.Message == "cycle":
			httpx.Error(w, http.StatusConflict, errParentLoop)
			return false
		case pgErr.Code == sqlstateInvalidParameter && pgErr.Message == "depth":
			httpx.Error(w, http.StatusConflict, errParentDepth)
			return false
		}
	}
	httpx.ServerError(w, r, err, "could not save the organisation")
	return false
}

// recordOwn writes the claim on this organisation's own trail, inside the
// profile's transaction and as its last statement, so the claim and its row
// commit together or not at all.
func (c *parentClaim) recordOwn(ctx context.Context, tx pgx.Tx, tenantID string) error {
	if !c.changed {
		return nil
	}
	if c.parentID == "" {
		return audit.RecordTx(ctx, tx, tenantID, c.actorID, "tenant.parent_withdrawn", "tenant_profile",
			map[string]any{"parent_tenant_id": c.previousID})
	}
	return audit.RecordTx(ctx, tx, tenantID, c.actorID, "tenant.parent_claimed", "tenant_profile",
		map[string]any{"parent_tenant_id": c.parentID})
}

// tellParents tells each parent the claim concerns — the one it now names, and
// the one it named before — once the profile has been committed.
func (c *parentClaim) tellParents(ctx context.Context, tenantID string) {
	if !c.changed {
		return
	}
	if c.previousID != "" {
		recordOnTrailOf(ctx, c.previousID, "tenant.child_withdrawn",
			map[string]any{"child_tenant_id": tenantID})
	}
	if c.parentID != "" {
		recordOnTrailOf(ctx, c.parentID, "tenant.child_claimed",
			map[string]any{"child_tenant_id": tenantID})
	}
}

// recordOnTrailOf writes an act on the other organisation's trail: the same
// audit.Record, bound to that organisation the way reporting's auditBothSides
// binds the grantor's side, so tenant_isolation's check on audit_events is the
// one that admits it. Without a user: the person who acted belongs to the
// other organisation and need not be anybody this one can look up; the
// organisation that acted is in the details.
//
// Best effort, after the commit, and deliberately not in the act's
// transaction. dbguard binds a connection to one organisation when it is
// acquired, so the acting side's transaction cannot pass the other side's
// tenant_isolation check; rebinding inside it would hand-roll dbguard in a
// handler. And it would take a second chain lock: the parent confirming takes
// parent-then-child, the child claiming child-then-parent, and two such
// transactions at once each hold the lock the other waits for. The acting
// side's own row is in the transaction (recordOwn, and the handlers below);
// a row lost here is logged at ERROR and counted as audit_record_failures_total.
func recordOnTrailOf(ctx context.Context, tenantID, action string, details map[string]any) {
	audit.Record(nexus.WithWorkspaceID(nexus.WithoutWorkspace(ctx), tenantID), tenantID, "", action,
		"tenant_profile", details)
}

// refusedByFunction tells a link function's own refusal from PostgreSQL
// refusing the call. Both are 42501; the second is a missing grant, which is
// ours to hear about and not the caller's to be told "forbidden" for.
func refusedByFunction(pgErr *pgconn.PgError) bool {
	return pgErr.Code == sqlstateInsufficientPrivilege && !strings.HasPrefix(pgErr.Message, "permission denied")
}

// refuseLink answers a failed call to one of the parent's functions.
func refuseLink(w http.ResponseWriter, r *http.Request, err error, message string) {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && refusedByFunction(pgErr) {
		httpx.Error(w, http.StatusForbidden, errNotADirectChild)
		return
	}
	httpx.ServerError(w, r, err, message)
}

// ChildLink is one organisation that names this one as its parent.
type ChildLink struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	// Confirmed is false while the claim waits for this organisation's answer.
	Confirmed bool `json:"confirmed"`
}

// HandleChildLinks lists the organisations that name this one as their
// parent, waiting and confirmed. Mounted behind requireAdmin, and the function
// asks again: the list is other organisations' rows.
func (h *Handlers) HandleChildLinks(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return
	}
	rows, err := h.db.Query(r.Context(),
		`SELECT child_id::text, child_name, confirmed_at IS NOT NULL
		   FROM workspace.child_links($1::uuid, $2::uuid)`, tenantID, claims.UserID)
	if err != nil {
		refuseLink(w, r, err, "could not load the child organisations")
		return
	}
	links, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (ChildLink, error) {
		var link ChildLink
		err := row.Scan(&link.ID, &link.Name, &link.Confirmed)
		return link, err
	})
	if err != nil {
		refuseLink(w, r, err, "could not load the child organisations")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"children": links})
}

// childLinkCall is what the two acts on a child's link have in common: the
// organisation and the person from the session, the child from the path.
func childLinkCall(w http.ResponseWriter, r *http.Request) (tenantID, actorID, childID string, ok bool) {
	tenantID, ok = nexus.RequireWorkspace(w, r)
	if !ok {
		return "", "", "", false
	}
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return "", "", "", false
	}
	parsed, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed organisation id")
		return "", "", "", false
	}
	return tenantID, claims.UserID, parsed.String(), true
}

// HandleConfirmChildLink confirms a child's claim. Behind requireAdmin and
// RefuseImpersonated.
func (h *Handlers) HandleConfirmChildLink(w http.ResponseWriter, r *http.Request) {
	tenantID, actorID, childID, ok := childLinkCall(w, r)
	if !ok {
		return
	}
	// The confirmation and this organisation's row in one transaction, the
	// row last; the child's row after the commit (recordOnTrailOf).
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.ServerError(w, r, err, "could not confirm the child organisation")
		return
	}
	defer func() { _ = tx.Rollback(r.Context()) }()
	var confirmed bool
	if err := tx.QueryRow(r.Context(),
		`SELECT workspace.confirm_parent_link($1::uuid, $2::uuid, $3::uuid)`,
		childID, tenantID, actorID).Scan(&confirmed); err != nil {
		refuseLink(w, r, err, "could not confirm the child organisation")
		return
	}
	// Confirming what is already confirmed is not a second act.
	if confirmed {
		if err := audit.RecordTx(r.Context(), tx, tenantID, actorID, "tenant.child_confirmed", "tenant_profile",
			map[string]any{"child_tenant_id": childID}); err != nil {
			httpx.ServerError(w, r, err, "could not confirm the child organisation")
			return
		}
	}
	if err := tx.Commit(r.Context()); err != nil {
		httpx.ServerError(w, r, err, "could not confirm the child organisation")
		return
	}
	if confirmed {
		recordOnTrailOf(r.Context(), childID, "tenant.parent_confirmed",
			map[string]any{"parent_tenant_id": tenantID})
	}
	w.WriteHeader(http.StatusNoContent)
}

// HandleRemoveChildLink declines a claim that is waiting, or removes a link
// that was confirmed; either way the child's claim is cleared. Behind
// requireAdmin and RefuseImpersonated.
func (h *Handlers) HandleRemoveChildLink(w http.ResponseWriter, r *http.Request) {
	tenantID, actorID, childID, ok := childLinkCall(w, r)
	if !ok {
		return
	}
	// As confirming: the act and this organisation's row in one transaction.
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.ServerError(w, r, err, "could not remove the child organisation")
		return
	}
	defer func() { _ = tx.Rollback(r.Context()) }()
	var wasConfirmed bool
	if err := tx.QueryRow(r.Context(),
		`SELECT workspace.remove_child_link($1::uuid, $2::uuid, $3::uuid)`,
		childID, tenantID, actorID).Scan(&wasConfirmed); err != nil {
		refuseLink(w, r, err, "could not remove the child organisation")
		return
	}
	action, childAction := "tenant.child_declined", "tenant.parent_declined"
	if wasConfirmed {
		action, childAction = "tenant.child_removed", "tenant.parent_removed"
	}
	if err := audit.RecordTx(r.Context(), tx, tenantID, actorID, action, "tenant_profile",
		map[string]any{"child_tenant_id": childID}); err != nil {
		httpx.ServerError(w, r, err, "could not remove the child organisation")
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		httpx.ServerError(w, r, err, "could not remove the child organisation")
		return
	}
	recordOnTrailOf(r.Context(), childID, childAction, map[string]any{"parent_tenant_id": tenantID})
	w.WriteHeader(http.StatusNoContent)
}
