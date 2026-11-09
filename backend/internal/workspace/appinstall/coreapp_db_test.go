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

// The console's core list (registry.core_apps, 00196) does what CoreApps does:
// the next sweep installs the app everywhere and nobody may switch it off;
// taken off the list, it is an ordinary app again and keeps its installations.
func TestAnAppTheConsoleMadeCoreIsEveryOrganisations(t *testing.T) {
	previous := appinstall.CoreApps
	appinstall.CoreApps = nil
	t.Cleanup(func() { appinstall.CoreApps = previous })
	pool := testPool(t)
	ctx := context.Background()
	if _, err := pool.Exec(ctx, `INSERT INTO registry.core_apps (app_id) VALUES ($1) ON CONFLICT DO NOTHING`, defaultAppID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.core_apps WHERE app_id = $1`, defaultAppID)
	})
	installer, tenantID := newSweptTenant(t)
	t.Cleanup(func() { _ = installer.LoadCoreApps(context.Background()) })

	if !appinstall.IsCore(defaultAppID) {
		t.Fatal("the sweep did not read the console's core list")
	}
	var on bool
	if err := pool.QueryRow(ctx,
		`SELECT enabled FROM workspace.app_installations WHERE tenant_id = $1 AND app_id = $2`,
		tenantID, defaultAppID).Scan(&on); err != nil || !on {
		t.Fatalf("the console's core app was not installed: %v %v", on, err)
	}
	if err := installer.SetEnabled(ctx, tenantID, "organisation", "", false); !errors.Is(err, appinstall.ErrCoreApp) {
		t.Fatalf("switching a core app off: got %v, want ErrCoreApp", err)
	}

	if _, err := pool.Exec(ctx, `DELETE FROM registry.core_apps WHERE app_id = $1`, defaultAppID); err != nil {
		t.Fatal(err)
	}
	if err := installer.EnsureDefaultApps(ctx); err != nil {
		t.Fatalf("sweep: %v", err)
	}
	if appinstall.IsCore(defaultAppID) {
		t.Fatal("an app taken off the core list is still core")
	}
	if err := installer.SetEnabled(ctx, tenantID, "organisation", "", false); err != nil {
		t.Fatalf("an ordinary app could not be switched off: %v", err)
	}
}
