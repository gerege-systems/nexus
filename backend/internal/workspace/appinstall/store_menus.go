/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall

import (
	"net/http"
	"strings"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/menu"
)

// HandleMenus answers the caller's menu: every entry they may see but the kinds
// of request, which are HandleRequestKinds'.
func (h *Handlers) HandleMenus(w http.ResponseWriter, r *http.Request) {
	menus, ok := h.visibleMenus(w, r)
	if !ok {
		return
	}
	screens := make([]nexus.MenuDefinition, 0, len(menus))
	for _, item := range menus {
		if !item.Request {
			screens = append(screens, item)
		}
	}
	httpx.JSON(w, http.StatusOK, withoutEmptyGroups(screens))
}

// HandleRequestKinds answers the kinds of request the caller's installed apps
// take (MenuDefinition.Request), under the same rules as their menu: enabled
// here, on this surface, readable by the caller. The Inbox lists them where a
// person makes a request.
func (h *Handlers) HandleRequestKinds(w http.ResponseWriter, r *http.Request) {
	menus, ok := h.visibleMenus(w, r)
	if !ok {
		return
	}
	kinds := make([]nexus.MenuDefinition, 0)
	for _, item := range menus {
		if item.Request {
			kinds = append(kinds, item)
		}
	}
	httpx.JSON(w, http.StatusOK, kinds)
}

// withoutEmptyGroups drops a group heading none of whose entries is left — an
// app whose only declared entries are kinds of request has no menu.
func withoutEmptyGroups(menus []nexus.MenuDefinition) []nexus.MenuDefinition {
	filled := map[string]bool{}
	for _, item := range menus {
		filled[item.ParentID] = true
	}
	out := menus[:0]
	for _, item := range menus {
		group := item.ParentID == "" && item.Path == "" && item.ExternalURL == ""
		if !group || filled[item.ID] {
			out = append(out, item)
		}
	}
	return out
}

// visibleMenus is the caller's menu, kinds of request included, filtered by
// what they may see; false when it has already answered with an error.
func (h *Handlers) visibleMenus(w http.ResponseWriter, r *http.Request) ([]nexus.MenuDefinition, bool) {
	// Not RequireWorkspace: that answers 401 for a caller with no workspace,
	// which is every personal/home caller, and /menus is open to them — see
	// its registration in service.go ("every signed-in user, in an
	// organisation or none"). claims.WorkspaceID is "" for exactly that
	// caller, and GetTenantMenus reads that as "build the personal menu"
	// rather than as a missing tenant.
	claims, ok := auth.RequireUser(w, r)
	if !ok {
		return nil, false
	}
	tenantID := claims.WorkspaceID

	// A personal caller gets the «Миний гэр» menu, an organisation caller the
	// «Байгууллага» one. The two are told apart by the workspace kind, not by
	// an empty tenant id: a personal workspace (kind='personal') carries a
	// tenant id just like an organisation does, and a session in no workspace
	// at all (kind='none', tenant id "") is personal too. Default to personal
	// so the only way to get the organisation menu is to positively be one.
	personal := true
	var slug string
	if tenantID != "" {
		var kind string
		if kindErr := h.db.QueryRow(r.Context(), `SELECT kind, slug FROM registry.tenants WHERE id = $1`, tenantID).Scan(&kind, &slug); kindErr == nil {
			personal = kind != "organisation"
		}
	}

	menus, err := menu.GetTenantMenus(r.Context(), h.installer, tenantID, claims.UserID, config.LocaleFromRequest(r), personal)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to fetch menus")
		return nil, false
	}
	// An organisation's address is its slug (/org/<slug>/…, short and unchanging), not the id the menu was built with.
	if !personal && slug != "" {
		menus = menu.AtAddress(menus, tenantID, slug)
	}
	if !claims.IsAdmin {
		// A personal caller holds no organisation permissions to look up. For a
		// session in no workspace (tenantID == "") the lookup would also error
		// 500 — GetUserPermissions runs "WHERE m.tenant_id = $1" against a uuid
		// column and "" is not a valid uuid. Either way the filter loop below
		// still runs: with no permissions it keeps exactly the menu items that
		// need none, which is the correct personal menu.
		permissions := map[string]bool{}
		if !personal {
			var permissionErr error
			permissions, permissionErr = h.permissions.GetUserPermissions(r.Context(), tenantID, claims.UserID)
			if permissionErr != nil {
				httpx.ServerError(w, r, permissionErr, "failed to resolve menu access")
				return nil, false
			}
		}
		visible := menus[:0]
		for _, item := range menus {
			// The App Store, the connectors, the API keys, the members and the roles are an admin's:
			// their APIs are RequireAdmin (join requests are decided in Messages › Incoming).
			if item.ID == menu.StoreItemID || item.ID == menu.ConnectionsItemID || item.ID == menu.StorageItemID || item.ID == menu.APIItemID ||
				item.ID == menu.MembersItemID || item.ID == menu.AccessItemID || item.ID == menu.JoinItemID ||
				item.ID == menu.ServicesSettingsItemID {
				continue
			}
			permission := h.appReadPermission(item.AppID)
			if item.ID == menu.ProfileItemID || item.ID == menu.PlanItemID {
				permission = menu.AccessPermission
			}
			// An external app in a personal menu is there because it is
			// installed for the person (DefaultPersonApps); its manifest's ".read" is
			// an organisation role's permission, which nobody holds here, and
			// applying it hid every such app from the person who installed it.
			if personal && h.isExternal(item.AppID) {
				permission = ""
			}
			if permission == "" || permissions[permission] {
				visible = append(visible, item)
			}
		}
		menus = visible
		// «Тохиргоо» is only a heading: with none of its rows left, it goes too.
		settingsRows := false
		for _, item := range menus {
			settingsRows = settingsRows || item.ParentID == menu.SettingsGroupID
		}
		if !settingsRows {
			kept := menus[:0]
			for _, item := range menus {
				if item.ID != menu.SettingsGroupID {
					kept = append(kept, item)
				}
			}
			menus = kept
		}
	}

	return menus, true
}

// appReadPermission decides which permission a menu entry is hidden behind.
//
// An external app has no Go module to ask — the whole point is that it arrives
// from a registry rather than from a compiler — so its manifest answers for it.
// A tenant that installs somebody else's HRMS is not thereby putting a link to
// it in front of every member of the organisation.
func (h *Handlers) appReadPermission(appID string) string {
	if app, found := h.installer.GetAppByID(appID); found && !app.Manifest.IsCompiled() {
		for _, permission := range app.Manifest.Permissions {
			if strings.HasSuffix(permission.Code, ".read") {
				return permission.Code
			}
		}
		// A manifest that asks for nothing is visible to the tenant that
		// installed it — the same answer a module gives when it declares no
		// menu permission.
		return ""
	}
	return appReadPermission(appID)
}

func (h *Handlers) isExternal(appID string) bool {
	app, found := h.installer.GetAppByID(appID)
	return found && !app.Manifest.IsCompiled()
}

// lookupModule is nexus.Get behind a seam.
//
// The seam is for tests. Both functions below resolve an app ID to a module,
// and a test that wants to assert on a made-up module would otherwise have to
// put it in the global registry — where the next test to build a Server finds
// it and tries to mount its routes. That is not hypothetical: it is how this
// variable came to exist.
var lookupModule = nexus.Get

// appReadPermission asks the module. It used to be a switch listing every app
// by name, which meant a module in another repository could not answer for
// itself — and losing the entry was silent, so an extracted app would keep
// appearing in everyone's sidebar. See nexus.AccessPolicy.
func appReadPermission(appID string) string {
	mod, found := lookupModule(appID)
	if !found {
		return ""
	}
	return nexus.MenuPermissionOf(mod)
}
