package nexus_test

import (
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

func TestAFrameMustBeAPlainPathUnderItsOwnApp(t *testing.T) {
	const app = "mn.eproperty.unit_registry"
	if got := nexus.AppSlug(app); got != "unit-registry" {
		t.Fatalf("AppSlug(%q) = %q", app, got)
	}
	for frame, ok := range map[string]bool{
		"":                                      true,
		"/r/unit-registry/":                     true,
		"/r/unit-registry/list":                 true,
		"/r/unit-registry/units/new/":           true,
		"/r/unit-registry":                      false,
		"/r/other/list":                         false,
		"/r/unit-registry//evil.example/x":      false,
		"/r/unit-registry/../api/v1/x":          false,
		"/r/unit-registry/list?x=1":             false,
		"/r/unit-registry/list#top":             false,
		"/r/unit-registry/a\\b":                 false,
		"https://evil.example/r/unit-registry/": false,
	} {
		err := nexus.MenuDefinition{ID: "x", Frame: frame}.ValidateFrame(app)
		if (err == nil) != ok {
			t.Errorf("ValidateFrame(%q) = %v, want ok=%v", frame, err, ok)
		}
	}
	if err := (nexus.MenuDefinition{ID: "x", Frame: "/r/unit-registry/", ExternalURL: "https://a.example"}).ValidateFrame(app); err == nil {
		t.Error("a Frame beside an ExternalURL was accepted")
	}
}
