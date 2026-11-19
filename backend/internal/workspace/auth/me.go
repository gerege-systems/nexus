/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package auth

import (
	"net/http"
	"sort"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
)

// WorkspaceKindNone is what /api/v1/auth/me reports for a session standing in
// no workspace: signed in, belonging to no organisation.
//
// A named value because it crosses the wire into the shell, where it decides
// which rail is drawn. Exported so the tests on both sides of that wire can
// name it rather than spelling the string twice and finding out in a browser.
const WorkspaceKindNone = "none"

func (h *Handlers) HandleMe(w http.ResponseWriter, r *http.Request) {
	claims, ok := RequireUser(w, r)
	if !ok {
		return
	}

	var name, email string
	var tenantName, workspaceKind string
	var sandbox bool
	_ = h.db.QueryRow(r.Context(), `SELECT name, email FROM registry.users WHERE id = $1`, claims.UserID).Scan(&name, &email)
	// kind comes back with the name because the shell decides which of two
	// layouts to draw from it, and a second round trip for one word on the
	// request every screen makes first is a second round trip on every screen.
	if claims.WorkspaceID != "" {
		_ = h.db.QueryRow(r.Context(), `SELECT name, kind, sandbox FROM registry.tenants WHERE id = $1`,
			claims.WorkspaceID).Scan(&tenantName, &workspaceKind, &sandbox)
	} else {
		// Signed in and standing in no workspace, which since 00094 is what
		// belonging to no organisation looks like.
		//
		// A word rather than an empty string, because the shell has to tell
		// three states apart and two of them are falsy: "the answer has not
		// arrived", "there is no workspace", and "there is one". An empty
		// string collapses the first two, and the screen it would draw for a
		// person who is merely still loading is a citizen's — briefly, on every
		// sign-in, including an administrator's.
		workspaceKind = WorkspaceKindNone
	}

	// The effective grant of every role the member holds, so a screen can hide
	// what the caller may not do. Administrators bypass the check, so their
	// list stays empty rather than enumerating the whole catalog.
	granted := make([]string, 0)
	// No workspace, no grants to read: the store would be asked about tenant "".
	if !claims.IsAdmin && claims.WorkspaceID != "" {
		if permissions, permErr := h.permissions.GetUserPermissions(r.Context(), claims.WorkspaceID, claims.UserID); permErr == nil {
			for code := range permissions {
				granted = append(granted, code)
			}
			sort.Strings(granted)
		}
	}

	var isRoot bool
	if claims.WorkspaceID != "" {
		_ = h.db.QueryRow(r.Context(), `
			SELECT EXISTS (SELECT 1 FROM workspace.memberships m
			                 JOIN workspace.membership_roles mr ON mr.membership_id = m.id
			                 JOIN workspace.roles ro ON ro.id = mr.role_id AND ro.tenant_id = m.tenant_id
			                WHERE m.tenant_id = $1 AND m.user_id = $2 AND m.active AND ro.code = 'root')`,
			claims.WorkspaceID, claims.UserID).Scan(&isRoot)
	}

	httpx.JSON(w, http.StatusOK, meResponse{
		ID:         claims.UserID,
		TenantID:   claims.WorkspaceID,
		TenantName: tenantName,
		// "organisation", "personal", or "none" for a session standing in no
		// workspace at all. The wire keeps saying tenant for the two fields
		// above, which existed before the word changed; this one is new, so it
		// is named for what the code now calls the thing.
		WorkspaceKind: workspaceKind,
		// A person's test organisation (migration 00164): the header marks it,
		// so a screen in test mode is never mistaken for the company's.
		Sandbox: sandbox,
		Name:    name,
		Email:   email,
		IsAdmin: claims.IsAdmin,
		// The organisation's root (migration 00194): its founder, who names its
		// administrators (/organisation/admins) and holds root-only permissions.
		IsRoot:      isRoot,
		Permissions: granted,
		// What the platform wants to tell this person right now: a Maintenance
		// window, or an announcement an operator broadcast.
		Notices: h.Notices(r.Context(), claims.WorkspaceID),
		// Whether a platform operator is inside this account right now. The
		// shell draws a banner from it that cannot be dismissed — the person
		// whose screen this is has a right to know, and so does anybody
		// looking over their shoulder.
		Impersonated: claims.Impersonated,
		// Whether the rail offers the device lines' screens (edgeViews).
		EdgeViews: edgeViews(),
		// The deployment's default dashboard: "classic" or "custom" (settings.Dashboard; the
		// older values "core", "board" and "focus" read as these). A person may choose the other.
		Dashboard: dashboardOf(settings.Get(settings.Dashboard)),
	})
}

// meResponse is the body of GET /api/v1/auth/me.
//
// A struct rather than a map so that the names the shell reads are written
// once, and a test can marshal them without a database: testdata/me.json is
// this struct as it crosses the wire, and the frontend's test draws the shell
// from that same file (frontends/classic/tests/me-contract.test.tsx). "notices" used to
// go out as "Notices", so the banner it feeds was never drawn, and nothing on
// either side of the wire said so.
type meResponse struct {
	ID            string   `json:"id"`
	TenantID      string   `json:"tenant_id"`
	TenantName    string   `json:"tenant_name"`
	WorkspaceKind string   `json:"workspace_kind"`
	Sandbox       bool     `json:"sandbox"`
	Name          string   `json:"name"`
	Email         string   `json:"email"`
	IsAdmin       bool     `json:"is_admin"`
	IsRoot        bool     `json:"is_root"`
	Permissions   []string `json:"permissions"`
	Notices       []Notice `json:"notices"`
	Impersonated  bool     `json:"impersonated"`
	EdgeViews     bool     `json:"edge_views"`
	Dashboard     string   `json:"dashboard"`
}

// dashboardOf names the deployment's default dashboard, reading the older values ("core",
// "board", 1.122's "focus") as the names that replaced them.
func dashboardOf(v string) string {
	if v == "custom" || v == "focus" || v == "board" {
		return "custom"
	}
	return "classic"
}

// edgeViews is whether the rail offers the device lines' screens: the
// console's setting in production, always outside it — a developer looks at
// those screens without the devices.
func edgeViews() bool {
	return settings.Bool(settings.EdgeViews) || !config.IsProduction()
}
