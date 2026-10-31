package appinstall_test

import (
	"context"
	"errors"
	"testing"

	"github.com/gerege-systems/nexus/backend/internal/workspace/appinstall"
)

// A core app is every organisation's: the sweep installs it, its administrator
// cannot switch it off, and one found switched off anyway (a row from before it
// was core) is switched back on by the next sweep.
//
//	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/appinstall/...
func TestACoreAppIsEveryOrganisationsAndCannotBeSwitchedOff(t *testing.T) {
	previous := appinstall.CoreApps
	appinstall.CoreApps = []string{defaultAppID}
	t.Cleanup(func() { appinstall.CoreApps = previous })
	pool := testPool(t)
	ctx := context.Background()
	installer, tenantID := newSweptTenant(t)

	enabled := func() bool {
		t.Helper()
		var on bool
		if err := pool.QueryRow(ctx,
			`SELECT enabled FROM workspace.app_installations WHERE tenant_id = $1 AND app_id = $2`,
			tenantID, defaultAppID).Scan(&on); err != nil {
			t.Fatalf("the core app was not installed: %v", err)
		}
		return on
	}
	if !enabled() {
		t.Fatal("the core app was installed switched off")
	}

	if err := installer.SetEnabled(ctx, tenantID, "organisation", "", false); !errors.Is(err, appinstall.ErrCoreApp) {
		t.Fatalf("switching a core app off: got %v, want ErrCoreApp", err)
	}
	if !enabled() {
		t.Fatal("a refused switch-off switched the core app off")
	}

	if _, err := pool.Exec(ctx,
		`UPDATE workspace.app_installations SET enabled = FALSE WHERE tenant_id = $1 AND app_id = $2`,
		tenantID, defaultAppID); err != nil {
		t.Fatal(err)
	}
	if err := installer.EnsureDefaultApps(ctx); err != nil {
		t.Fatalf("sweep: %v", err)
	}
	if !enabled() {
		t.Fatal("the sweep left a core app switched off")
	}
}
