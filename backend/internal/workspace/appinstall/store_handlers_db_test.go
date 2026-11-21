/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * HandleMenus for a home caller — the caller GetUserPermissions cannot answer
 * for, because "" is not a tenant.
 */

package appinstall

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/workspace/access"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/internal/workspace/menu"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// menusFor fires a signed-in, non-admin request at HandleMenus and decodes
// whatever it answers with.
func menusFor(t *testing.T, h *Handlers, claims auth.UserClaims) (*httptest.ResponseRecorder, []nexus.MenuDefinition) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/api/v1/menus", nil)
	req = req.WithContext(auth.WithUserContext(context.Background(), claims))
	rec := httptest.NewRecorder()
	h.HandleMenus(rec, req)

	var menus []nexus.MenuDefinition
	if rec.Code == http.StatusOK {
		if err := json.Unmarshal(rec.Body.Bytes(), &menus); err != nil {
			t.Fatalf("decode menus: %v", err)
		}
	}
	return rec, menus
}

// TestHandleMenusForAHomeCallerDoesNotFailOnAnEmptyTenant is the regression
// test: a personal/home caller has claims.WorkspaceID == "" and
// claims.IsAdmin == false, and HandleMenus used to hand that "" straight to
// GetUserPermissions as a tenant id — which runs "WHERE m.tenant_id = $1"
// against a uuid column and fails every time with "invalid input syntax for
// type uuid", turning every home user's /menus into a 500. The fix skips the
// lookup for an empty tenant while still running the visibility filter, so a
// home caller keeps seeing exactly the menu items that need no permission —
// starting with the profile app every person is given by default.
func TestHandleMenusForAHomeCallerDoesNotFailOnAnEmptyTenant(t *testing.T) {
	pool := historyPool(t)

	var userID string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Home Caller') RETURNING id::text`,
		"home-caller-"+uuid.NewString()+"@identity.invalid").Scan(&userID); err != nil {
		t.Fatalf("create a user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, userID)
	})

	ai := NewAppInstaller(pool, nil, "1.0.0")
	h := &Handlers{db: pool, installer: ai, permissions: access.NewSQLPermissionStore(pool)}

	rec, menus := menusFor(t, h, auth.UserClaims{UserID: userID, WorkspaceID: "", IsAdmin: false})
	if rec.Code != http.StatusOK {
		t.Fatalf("home caller: got %d, want 200 (body: %s)", rec.Code, rec.Body.String())
	}

	found := false
	for _, m := range menus {
		if m.Path == "/account/dashboard" {
			found = true
			break
		}
	}
	if !found {
		t.Fatalf("expected the default profile menu in a home caller's menus, got %+v", menus)
	}
}

// TestHandleMenusForAnOrgCallerStillFiltersByPermission is the "did not break
// the org path" check: a member with no granted permissions still has a
// permission-gated app's menu entry hidden, exactly as before this change —
// only the empty-tenant case skips the lookup now, not the org one.
func TestHandleMenusForAnOrgCallerStillFiltersByPermission(t *testing.T) {
	pool := historyPool(t)
	tenantID, userID, appID, _ := installedApp(t, pool)

	gated := catalog.CatalogApp{
		ID: appID, Slug: "gated-" + uuid.NewString()[:8], Name: "Gated App",
		Version: "1.0.0", Visibility: "public",
		Manifest: catalog.Manifest{
			ID: appID, Name: "Gated App", Version: "1.0.0",
			Type:        catalog.TypeExternal,
			Surfaces:    []string{catalog.SurfaceWorkspace},
			External:    &catalog.ExternalSpec{LaunchURL: "https://gated.test/launch"},
			Permissions: []nexus.PermissionDefinition{{Code: "gated.read", Name: "Read"}},
		},
	}
	ai := NewAppInstaller(pool, []catalog.CatalogApp{gated}, "1.0.0")
	h := &Handlers{db: pool, installer: ai, permissions: access.NewSQLPermissionStore(pool)}

	rec, menus := menusFor(t, h, auth.UserClaims{UserID: userID, WorkspaceID: tenantID, IsAdmin: false})
	if rec.Code != http.StatusOK {
		t.Fatalf("org caller: got %d, want 200 (body: %s)", rec.Code, rec.Body.String())
	}
	for _, m := range menus {
		if m.AppID == appID {
			t.Fatalf("a member with no grant should not see the gated app's menu entry, got %+v", m)
		}
		// Installing and the connectors are an admin's; a member is shown neither.
		if m.ID == menu.StoreItemID || m.ID == menu.ConnectionsItemID {
			t.Fatalf("a member who is not an admin should not see the App Store or the connectors, got %+v", m)
		}
		// «Удирдлага» — the record and the plan for whoever may manage access, the members
		// and access control for an admin — is not for a member with no grant, and with
		// none of its rows left the heading goes too.
		if m.ID == menu.AccessItemID || m.ID == menu.MembersItemID || m.ID == menu.ProfileItemID ||
			m.ID == menu.PlanItemID || m.ID == menu.SettingsGroupID {
			t.Fatalf("a member with no grant should not see Удирдлага, got %+v", m)
		}
	}
}

// TestHandleMenusForAPersonalWorkspaceGetsTheProfileMenu is the regression for
// the bug where a personal workspace showed the «Байгууллага» app. A personal
// workspace (kind='personal') carries a real tenant id, so gating the menu on
// tenantID == "" treated it as an organisation and drew the org built-ins. The
// fix reads the workspace kind: a personal workspace gets the «Миний гэр»
// menu and never the organisation one.
func TestHandleMenusForAPersonalWorkspaceGetsTheProfileMenu(t *testing.T) {
	pool := historyPool(t)
	ctx := context.Background()
	suffix := uuid.NewString()[:8]

	var userID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1,'x','Personal Owner') RETURNING id::text`,
		"personal-"+suffix+"@identity.invalid").Scan(&userID); err != nil {
		t.Fatalf("create a user: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(ctx, `DELETE FROM registry.users WHERE id = $1`, userID) })

	var tenantID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.tenants (name, slug, kind, owner_user_id) VALUES ($1, $2, 'personal', $3) RETURNING id::text`,
		"Home "+suffix, "home-"+suffix, userID).Scan(&tenantID); err != nil {
		t.Fatalf("create a personal workspace: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(ctx, `DELETE FROM registry.tenants WHERE id = $1`, tenantID) })

	ai := NewAppInstaller(pool, nil, "1.0.0")
	h := &Handlers{db: pool, installer: ai, permissions: access.NewSQLPermissionStore(pool)}

	rec, menus := menusFor(t, h, auth.UserClaims{UserID: userID, WorkspaceID: tenantID, IsAdmin: false})
	if rec.Code != http.StatusOK {
		t.Fatalf("personal workspace: got %d, want 200 (body: %s)", rec.Code, rec.Body.String())
	}

	profile, org := false, false
	for _, m := range menus {
		if m.Path == "/account/dashboard" {
			profile = true
		}
		if strings.HasPrefix(m.Path, "/org/") || m.Path == "/apps" {
			org = true
		}
	}
	if !profile || org {
		t.Fatalf("a personal workspace should get the profile menu and no organisation app; profile=%v org=%v menus=%+v", profile, org, menus)
	}
}

// TestHandleMenusShowsAPersonTheExternalAppTheyInstalled: a manifest's
// ".read" is an organisation role's permission, and nobody in a personal menu
// holds one — so filtering by it hid every person-surface external app (mini
// apps included) from the very person who installed it.
func TestHandleMenusShowsAPersonTheExternalAppTheyInstalled(t *testing.T) {
	pool := historyPool(t)

	var userID string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Mini App Person') RETURNING id::text`,
		"mini-app-person-"+uuid.NewString()+"@identity.invalid").Scan(&userID); err != nil {
		t.Fatalf("create a user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = $1`, userID)
	})

	app := catalog.CatalogApp{
		ID: "mn.test.miniapp." + uuid.NewString()[:8], Slug: "mini-" + uuid.NewString()[:8], Name: "Mini", Version: "1.0.0",
		Manifest: catalog.Manifest{
			Type: catalog.TypeExternal, Surfaces: []string{catalog.SurfacePerson},
			External:    &catalog.ExternalSpec{LaunchURL: "https://mini.test/", Embed: "iframe"},
			Permissions: []nexus.PermissionDefinition{{Code: "mini.read", Name: "Open"}},
			Menus:       []nexus.MenuDefinition{{ID: "mini_home", Label: "Mini", ExternalURL: "https://mini.test/"}},
		},
	}
	app.Manifest.ID, app.Manifest.Version = app.ID, app.Version
	ai := NewAppInstaller(pool, []catalog.CatalogApp{app}, "1.0.0")
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO workspace.person_app_installations (user_id, app_id, installed_version, enabled) VALUES ($1, $2, '1.0.0', TRUE)`,
		userID, app.ID); err != nil {
		t.Fatalf("install: %v", err)
	}
	h := &Handlers{db: pool, installer: ai, permissions: access.NewSQLPermissionStore(pool)}

	rec, menus := menusFor(t, h, auth.UserClaims{UserID: userID})
	if rec.Code != http.StatusOK {
		t.Fatalf("got %d: %s", rec.Code, rec.Body.String())
	}
	for _, m := range menus {
		if m.ID == "mini_home" {
			if m.Path != "/apps/ext/"+app.Slug {
				t.Errorf("mini app entry path = %q", m.Path)
			}
			return
		}
	}
	t.Fatalf("the person's own mini app is missing from their menu: %+v", menus)
}
