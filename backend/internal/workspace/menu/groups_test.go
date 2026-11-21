package menu_test

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/menu"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// An app's menu is the groups it names. A manifest declares them as entries
// with no path, names them in Mongolian with "labels", and hangs its screens
// under them by parent_id; an entry that names another app's group, or none,
// goes into a group named after the app — not into a «Модуль» of the
// platform's.
func TestAnAppsMenuIsTheGroupsItNamed(t *testing.T) {
	var manifest catalog.Manifest
	if err := json.Unmarshal([]byte(`{
		"type": "external",
		"menus": [
			{"id": "documents", "label": "Documents", "labels": {"mn": "Гэрээ"}, "icon": "file-text", "order": 10},
			{"id": "setup", "label": "Setup", "labels": {"mn": "Тохируулга"}, "icon": "settings", "order": 20},
			{"id": "list", "parent_id": "documents", "label": "All", "labels": {"mn": "Бүгд"}, "external_url": "https://x.example/list", "icon": "list", "order": 10},
			{"id": "templates", "parent_id": "setup", "label": "Templates", "external_url": "https://x.example/templates", "icon": "copy", "order": 10},
			{"id": "foreign", "parent_id": "platform_modules", "label": "Foreign", "external_url": "https://x.example/foreign", "icon": "box"},
			{"id": "loose", "label": "Loose", "external_url": "https://x.example/loose", "icon": "box"},
			{"id": "inbox", "parent_id": "documents", "place": "inbox", "label": "To sign", "external_url": "https://x.example/inbox", "icon": "inbox"},
			{"id": "signature", "place": "settings", "label": "Signature", "external_url": "https://x.example/sig", "icon": "pen"},
			{"id": "odd", "place": "elsewhere", "label": "Odd", "external_url": "https://x.example/odd", "icon": "box"}
		]
	}`), &manifest); err != nil {
		t.Fatalf("manifest: %v", err)
	}
	app := catalog.CatalogApp{ID: "mn.test.contracts", Slug: "contracts", Name: "Contracts",
		Translations: map[string]catalog.CatalogAppText{"mn": {Name: "Гэрээ хийх"}}, Manifest: manifest}

	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{ids: []string{app.ID}, catalogApps: []catalog.CatalogApp{app}}, "tenant", "user-1", "mn", false)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	type row struct{ parent, label string }
	got := map[string]row{}
	for _, m := range menus {
		if m.AppID == app.ID {
			got[m.ID] = row{m.ParentID, m.Label}
			if m.Labels != nil {
				t.Errorf("%s: the other languages went back to the caller: %v", m.ID, m.Labels)
			}
			if m.AppName != "Гэрээ хийх" {
				t.Errorf("%s: app name %q, want the caller's language", m.ID, m.AppName)
			}
		}
	}
	want := map[string]row{
		"contracts:documents": {"", "Гэрээ"},
		"contracts:setup":     {"", "Тохируулга"},
		"list":                {"contracts:documents", "Бүгд"},
		"templates":           {"contracts:setup", "Templates"},
		"foreign":             {"contracts_menu", "Foreign"},
		"loose":               {"contracts_menu", "Loose"},
		// In a platform's place, in no group of the app's; a place it does not know is the app's menu.
		"inbox":          {"", "To sign"},
		"signature":      {"", "Signature"},
		"odd":            {"contracts_menu", "Odd"},
		"contracts_menu": {"", "Гэрээ хийх"},
	}
	if len(got) != len(want) {
		t.Fatalf("rows %v, want %v", got, want)
	}
	for id, w := range want {
		if got[id] != w {
			t.Errorf("%s: %+v, want %+v", id, got[id], w)
		}
	}
}

// An app that names every screen's group gets no group of the platform's.
func TestAnAppWhoseScreensAllHaveGroupsGetsNoExtraOne(t *testing.T) {
	app := catalog.CatalogApp{ID: "mn.test.tidy", Slug: "tidy", Name: "Tidy", Manifest: catalog.Manifest{Type: catalog.TypeExternal}}
	if err := json.Unmarshal([]byte(`[
		{"id": "work", "label": "Work"},
		{"id": "today", "parent_id": "work", "label": "Today", "external_url": "https://x.example/today"}
	]`), &app.Manifest.Menus); err != nil {
		t.Fatalf("menus: %v", err)
	}
	menus, err := menu.GetTenantMenus(context.Background(),
		enabledStore{ids: []string{app.ID}, catalogApps: []catalog.CatalogApp{app}}, "tenant", "user-1", "en", false)
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	for _, m := range menus {
		if m.ID == "tidy_menu" {
			t.Fatalf("a group the app did not ask for: %+v", m)
		}
	}
}

// A service (Place "services") is a card on «Үйлчилгээ», not a row of the
// app's menu: its description in the caller's language, and «Үйлчилгээ» in the
// menu in every workspace, as a phone's tab is.
func TestAServiceIsACardOnServices(t *testing.T) {
	app := catalog.CatalogApp{ID: "mn.test.notary", Slug: "notary", Name: "Notary", Manifest: catalog.Manifest{Type: catalog.TypeExternal, Surfaces: []string{catalog.SurfacePerson}}}
	if err := json.Unmarshal([]byte(`[
		{"id": "book", "place": "services", "label": "Book a notary", "labels": {"mn": "Нотариат захиалах"},
		 "description": "Pick a time", "descriptions": {"mn": "Цаг сонгоно"}, "external_url": "https://x.example/book", "icon": "calendar"}
	]`), &app.Manifest.Menus); err != nil {
		t.Fatalf("menus: %v", err)
	}
	read := func(apps ...catalog.CatalogApp) map[string]nexus.MenuDefinition {
		ids := []string{}
		for _, a := range apps {
			ids = append(ids, a.ID)
		}
		menus, err := menu.GetTenantMenus(context.Background(), enabledStore{personIDs: ids, catalogApps: apps}, "tenant", "user-1", "mn", true)
		if err != nil {
			t.Fatalf("menus: %v", err)
		}
		out := map[string]nexus.MenuDefinition{}
		for _, m := range menus {
			out[m.ID] = m
		}
		return out
	}
	got := read(app)
	book := got["book"]
	if book.ParentID != "" || book.Place != nexus.PlaceServices || book.Label != "Нотариат захиалах" ||
		book.Description != "Цаг сонгоно" || book.Descriptions != nil {
		t.Fatalf("the service: %+v", book)
	}
	if got[menu.ServicesItemID].Path != "/account/services" {
		t.Fatalf("«Үйлчилгээ»: %+v", got[menu.ServicesItemID])
	}
}
