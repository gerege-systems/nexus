package menu_test

import (
	"context"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/menu"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

func externalApp(slug, embed string) catalog.CatalogApp {
	id := "mn.test." + slug
	return catalog.CatalogApp{
		ID: id, Slug: slug, Name: slug,
		Manifest: catalog.Manifest{
			ID: id, Type: catalog.TypeExternal,
			External: &catalog.ExternalSpec{LaunchURL: "https://" + slug + ".test/", Embed: embed},
			Menus:    []nexus.MenuDefinition{{ID: slug + "_home", Label: slug, ExternalURL: "https://" + slug + ".test/"}},
		},
	}
}

func TestAMiniAppOpensInsideTheShellAndATabAppStillLinksOut(t *testing.T) {
	mini, tab := externalApp("mini", "iframe"), externalApp("tab", "")
	menus, err := menu.GetTenantMenus(context.Background(), enabledStore{
		ids: []string{mini.ID, tab.ID}, catalogApps: []catalog.CatalogApp{mini, tab},
	}, "tenant", "user-1", "en", false)
	if err != nil {
		t.Fatal(err)
	}
	found := map[string]nexus.MenuDefinition{}
	for _, item := range menus {
		found[item.ID] = item
	}
	if got := found["mini_home"]; got.Path != "/apps/ext/mini" || got.ExternalURL != "" {
		t.Errorf("mini app entry = %+v, want an in-shell path", got)
	}
	if got := found["tab_home"]; got.Path != "" || got.ExternalURL != "https://tab.test/" {
		t.Errorf("new_tab entry = %+v, want it to keep linking out", got)
	}
}
