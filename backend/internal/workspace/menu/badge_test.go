package menu_test

import (
	"context"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/menu"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// A badge that is not an API path on this site is dropped; the screen it was
// on stays in the menu — for a compiled module and for a manifest app alike.
func TestAnInvalidBadgeIsDroppedNotTheRow(t *testing.T) {
	mod := framedModule{id: "mn.test.badge.units"}
	nexus.Register(badgedModule{mod})
	pkg := externalApp("badged", "iframe")
	pkg.Manifest.Menus[0].Badge = "https://evil.example/count"
	pkg.Manifest.Menus = append(pkg.Manifest.Menus, nexus.MenuDefinition{
		ID: "badged_ok", Label: "Ok", ExternalURL: "https://badged.test/ok", Badge: "/api/v1/badged/count",
	})
	menus, err := menu.GetTenantMenus(context.Background(), enabledStore{
		ids: []string{mod.id, pkg.ID}, catalogApps: []catalog.CatalogApp{pkg},
	}, "tenant", "user-1", "en", false)
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]string{}
	for _, m := range menus {
		got[m.ID] = m.Badge
	}
	want := map[string]string{
		"units_good":  "/api/v1/units/unread",
		"units_bad":   "",
		"badged_home": "",
		"badged_ok":   "/api/v1/badged/count",
	}
	for id, badge := range want {
		b, ok := got[id]
		if !ok {
			t.Errorf("%s: the row was dropped", id)
		} else if b != badge {
			t.Errorf("%s: badge %q, want %q", id, b, badge)
		}
	}
}

type badgedModule struct{ framedModule }

func (badgedModule) Menus() []nexus.MenuDefinition {
	return []nexus.MenuDefinition{
		{ID: "units_good", Label: "Good", Frame: "/r/units/list", Icon: "box", Badge: "/api/v1/units/unread"},
		{ID: "units_bad", Label: "Bad", Frame: "/r/units/", Icon: "box", Badge: "/api/v1/../../r/units/x"},
	}
}
