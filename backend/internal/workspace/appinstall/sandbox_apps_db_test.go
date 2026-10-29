package appinstall_test

import (
	"context"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/appinstall"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// A sandbox arrives with the distribution's sandbox apps, opens on the first of
// them, gets one it lacks the next time it is opened, and keeps an app its
// owner removed removed.
func TestASandboxGetsItsAppsOnceAndKeepsARemovalRemoved(t *testing.T) {
	pool := testPool(t)
	ctx := context.Background()
	nexus.Register(defaultAppModule{})
	previous := appinstall.DefaultSandboxApps
	appinstall.DefaultSandboxApps = []string{defaultAppID}
	t.Cleanup(func() { appinstall.DefaultSandboxApps = previous })

	var tenantID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.tenants (slug, name) VALUES ('sbx-' || substr(md5(random()::text), 1, 10), 'Sandbox test')
		 RETURNING id::text`).Scan(&tenantID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1`, tenantID) })

	installer := appinstall.NewAppInstaller(pool, []catalog.CatalogApp{organisationCatalogApp()}, "1.0.0")
	if err := installer.SyncCatalog(ctx); err != nil {
		t.Fatalf("sync: %v", err)
	}
	for range 2 {
		if err := installer.EnsureSandboxApps(ctx, tenantID, appinstall.SystemActor); err != nil {
			t.Fatalf("ensure: %v", err)
		}
	}
	var rows int
	var landing string
	if err := pool.QueryRow(ctx,
		`SELECT (SELECT count(*) FROM workspace.app_installations WHERE tenant_id = $1 AND app_id = $2),
		        COALESCE((SELECT landing_app FROM registry.tenants WHERE id = $1), '')`,
		tenantID, defaultAppID).Scan(&rows, &landing); err != nil {
		t.Fatal(err)
	}
	if rows != 1 || landing != defaultAppID {
		t.Fatalf("installations %d, landing %q; want one, opening on it", rows, landing)
	}

	if err := installer.SetEnabled(ctx, tenantID, "organisation", appinstall.SystemActor, false); err != nil {
		t.Fatalf("remove: %v", err)
	}
	if err := installer.EnsureSandboxApps(ctx, tenantID, appinstall.SystemActor); err != nil {
		t.Fatal(err)
	}
	var enabled bool
	if err := pool.QueryRow(ctx,
		`SELECT enabled FROM workspace.app_installations WHERE tenant_id = $1 AND app_id = $2`,
		tenantID, defaultAppID).Scan(&enabled); err != nil {
		t.Fatal(err)
	}
	if enabled {
		t.Error("opening the sandbox again put back an app its owner removed")
	}
}
