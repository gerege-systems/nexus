package signing

import (
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/menu"
)

// The menu shows «Гарын үсэг» to whoever may read the rail.
func TestMenuGatesSigningOnTheRailsReadPermission(t *testing.T) {
	if menu.SigningPermission != PermRead {
		t.Fatalf("menu.SigningPermission = %q, want %q", menu.SigningPermission, PermRead)
	}
}
