package menu

import "testing"

// Addresses modules built elsewhere still declare are moved to /apps, query kept.
func TestAppsPathMovesOldAddresses(t *testing.T) {
	for in, want := range map[string]string{
		"/module/units/plain":  "/apps/units/plain",
		"/kiosk-admin":         "/apps/kiosk",
		"/org/settings/access": "/org/settings/access",
		"/documents-archive":   "/documents-archive",
	} {
		if got := appsPath(in); got != want {
			t.Errorf("appsPath(%q) = %q, want %q", in, got, want)
		}
	}
}
