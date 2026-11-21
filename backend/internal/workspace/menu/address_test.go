package menu_test

import (
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/menu"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// An organisation's rows are addressed by its slug; everything else is left as it is.
func TestAtAddressPutsTheSlugInTheOrganisationsRows(t *testing.T) {
	got := menu.AtAddress([]nexus.MenuDefinition{
		{Path: "/org/t-1/settings/members"},
		{Path: "/org/t-12/dashboard"},
		{Path: "/apps/kiosk"},
	}, "t-1", "demo")
	want := []string{"/org/demo/settings/members", "/org/t-12/dashboard", "/apps/kiosk"}
	for i, m := range got {
		if m.Path != want[i] {
			t.Errorf("%d: got %q, want %q", i, m.Path, want[i])
		}
	}
}
