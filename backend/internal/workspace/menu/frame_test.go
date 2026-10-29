package menu_test

import (
	"context"
	"net/http"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/menu"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
)

// framedModule serves workspace pages; personFramedModule adds person pages.
type framedModule struct{ id string }

func (m framedModule) ID() string                                               { return m.id }
func (framedModule) Name() string                                               { return "Units" }
func (framedModule) Version() string                                            { return "1.0.0" }
func (framedModule) Dependencies() []nexus.Dependency                           { return nil }
func (framedModule) Permissions() []nexus.PermissionDefinition                  { return nil }
func (framedModule) RegisterRoutes(chi.Router, func(http.Handler) http.Handler) {}
func (framedModule) RegisterPages(chi.Router, func(http.Handler) http.Handler)  {}
func (framedModule) Menus() []nexus.MenuDefinition {
	return []nexus.MenuDefinition{
		{ID: "units_list", Label: "Units", Path: "/ignored", Frame: "/r/units/list", Icon: "box"},
		{ID: "units_home", Label: "Home", Frame: "/r/units/", Icon: "box"},
		{ID: "units_foreign", Label: "Foreign", Frame: "/r/other/list", Icon: "box"},
		{ID: "units_escape", Label: "Escape", Frame: "/r/units/../../api/v1/x", Icon: "box"},
		{ID: "units_offsite", Label: "Offsite", Frame: "https://evil.example/r/units/", Icon: "box"},
		// Declared with the old prefix, as modules built elsewhere still do: the
		// menu moves it to /apps (appsPath).
		{ID: "units_plain", Label: "Plain", Path: "/module/units/plain", Icon: "box"},
	}
}

// A Frame entry is rewritten to the shell's frame screen; one that names a
// page outside its own module's tree is left out, and an ordinary entry is
// untouched.
func TestAFrameEntryPointsAtTheShellsFrameScreen(t *testing.T) {
	mod := framedModule{id: "mn.test.frame.units"}
	nexus.Register(mod)
	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{ids: []string{mod.id}}, "tenant", "user-1", "en", false)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	got := map[string]string{}
	for _, m := range menus {
		if m.AppID == mod.id {
			got[m.ID] = m.Path
		}
	}
	want := map[string]string{
		"units_menu":  "",
		"units_list":  "/apps/frame/units/list",
		"units_home":  "/apps/frame/units/",
		"units_plain": "/apps/units/plain",
	}
	if len(got) != len(want) {
		t.Fatalf("entries %v, want %v", got, want)
	}
	for id, path := range want {
		if got[id] != path {
			t.Errorf("%s: path %q, want %q", id, got[id], path)
		}
	}
}

// A personal caller is pointed at the person tree — and only when the module
// serves one; a workspace-only page has nowhere to go in a home.
func TestAPersonalCallerIsFramedIntoThePersonTree(t *testing.T) {
	workspaceOnly := framedModule{id: "mn.test.frame.wsonly.units"}
	person := personFramedModule{framedModule{id: "mn.test.frame.person.units"}}
	nexus.Register(workspaceOnly)
	nexus.Register(person)
	surfaces := []string{catalog.SurfacePerson, catalog.SurfaceWorkspace}
	store := enabledStore{
		personIDs: []string{workspaceOnly.id, person.id},
		catalogApps: []catalog.CatalogApp{
			{ID: workspaceOnly.id, Manifest: catalog.Manifest{ID: workspaceOnly.id, Surfaces: surfaces}},
			{ID: person.id, Manifest: catalog.Manifest{ID: person.id, Surfaces: surfaces}},
		},
	}
	menus, err := menu.GetTenantMenus(context.Background(), store, "", "user-1", "en", true)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	var personPath string
	for _, m := range menus {
		if m.ID == "units_list" && m.AppID == workspaceOnly.id {
			t.Errorf("a workspace-only page was offered to a personal caller: %+v", m)
		}
		if m.ID == "units_list" && m.AppID == person.id {
			personPath = m.Path
		}
	}
	if personPath != "/account/frame/units/list" {
		t.Fatalf("the person entry points at %q, want /account/frame/units/list", personPath)
	}
}

type personFramedModule struct{ framedModule }

func (personFramedModule) RegisterPersonPages(chi.Router, func(http.Handler) http.Handler) {}
