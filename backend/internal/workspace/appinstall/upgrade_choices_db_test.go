package appinstall_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/testutil"
	"github.com/gerege-systems/nexus/backend/internal/workspace/appinstall"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// An upgrade moves what an organisation has; it does not change what the
// organisation decided about it. An app switched off stays off, a dependency
// switched off stays off, and a permission an administrator took from a role
// is not handed back — only the codes the new version adds are granted.
//
// The code under test runs on testutil.AppPool, as production runs it: the
// sweep on the platform path (the login role), an administrator's install and
// upgrade as the organisation (the tenant role). Fixtures and the reads that
// check them are the owner's.
//
//	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/appinstall/ -run Upgrade
type choiceFixture struct {
	owner    *pgxpool.Pool
	app      *pgxpool.Pool
	tenantID string
	stamp    string
}

func newChoiceFixture(t *testing.T) choiceFixture {
	t.Helper()
	owner := testutil.DB(t)
	app := testutil.AppPool(t)
	audit.UseDatabase(app)
	t.Cleanup(func() { audit.UseDatabase(nil) })

	stamp := fmt.Sprintf("%d", time.Now().UnixNano())
	var tenantID string
	if err := owner.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, 'Upgrade choices') RETURNING id::text`,
		"upch-"+stamp).Scan(&tenantID); err != nil {
		t.Fatalf("tenant: %v", err)
	}
	t.Cleanup(func() {
		ctx := context.Background()
		_, _ = owner.Exec(ctx, `DELETE FROM registry.tenants WHERE id = $1::uuid`, tenantID)
		_, _ = owner.Exec(ctx, `DELETE FROM registry.app_versions WHERE app_id LIKE $1`, "io.test.upch"+stamp+".%")
		_, _ = owner.Exec(ctx, `DELETE FROM registry.apps WHERE id LIKE $1`, "io.test.upch"+stamp+".%")
		_, _ = owner.Exec(ctx, `DELETE FROM registry.permissions WHERE code LIKE $1`, "upch"+stamp+".%")
	})
	return choiceFixture{owner: owner, app: app, tenantID: tenantID, stamp: stamp}
}

func (f choiceFixture) tenantCtx() context.Context { return testutil.TenantContext(f.tenantID, "") }

// code is a permission code of this test's own, so the shared registry is
// never asked about another test's.
func (f choiceFixture) code(suffix string) string { return "upch" + f.stamp + "." + suffix }

// external is a third party's app at version, asking for the codes given and
// needing the apps named.
func (f choiceFixture) external(name, version string, codes []string, needs ...string) catalog.CatalogApp {
	id := "io.test.upch" + f.stamp + "." + name
	manifest := catalog.Manifest{
		ID: id, Name: name, Version: version, Type: catalog.TypeExternal,
		External: &catalog.ExternalSpec{LaunchURL: "https://" + name + ".upch.test/sso", Embed: "new_tab"},
	}
	for _, code := range codes {
		manifest.Permissions = append(manifest.Permissions, nexus.PermissionDefinition{Code: code, Name: code})
	}
	for _, dep := range needs {
		manifest.Dependencies = append(manifest.Dependencies, nexus.Dependency{ID: dep})
	}
	return catalog.CatalogApp{
		ID: id, Slug: "upch-" + name + "-" + f.stamp, Name: name,
		Version: version, Visibility: "public", Manifest: manifest,
	}
}

// publish is a new catalogue reaching the deployment: the installer's list,
// the version history the sweep compares against, and every app in this
// deployment's store (registry.local_apps), so an external one may be
// installed at all.
func (f choiceFixture) publish(t *testing.T, installer *appinstall.AppInstaller, apps ...catalog.CatalogApp) {
	t.Helper()
	installer.SetCatalog(apps)
	if err := installer.SyncCatalog(context.Background()); err != nil {
		t.Fatalf("sync the catalogue: %v", err)
	}
	for _, app := range apps {
		if _, err := f.owner.Exec(context.Background(),
			`INSERT INTO registry.local_apps (app_id, kind) VALUES ($1, 'organisation') ON CONFLICT DO NOTHING`,
			app.ID); err != nil {
			t.Fatalf("add %s to the local store: %v", app.ID, err)
		}
	}
}

// sweep is AutoUpdate as the catalogue timer runs it, and the entry it
// upgraded for appID.
func (f choiceFixture) sweep(t *testing.T, installer *appinstall.AppInstaller, appID string) {
	t.Helper()
	result, err := installer.AutoUpdate(context.Background())
	if err != nil {
		t.Fatalf("sweep: %v", err)
	}
	for _, entry := range result.Upgraded {
		if entry.TenantID == f.tenantID && entry.AppID == appID {
			return
		}
	}
	t.Fatalf("the sweep did not upgrade %s (upgraded %+v, held %+v)", appID, result.Upgraded, result.Held)
}

type installationRow struct {
	version string
	enabled bool
	status  string
}

func (f choiceFixture) installation(t *testing.T, appID string) installationRow {
	t.Helper()
	var row installationRow
	if err := f.owner.QueryRow(context.Background(),
		`SELECT installed_version, enabled, status FROM workspace.app_installations
		  WHERE tenant_id = $1::uuid AND app_id = $2`, f.tenantID, appID).Scan(&row.version, &row.enabled, &row.status); err != nil {
		t.Fatalf("read the installation of %s: %v", appID, err)
	}
	return row
}

// holders is which of the organisation's roles hold code, by role code.
func (f choiceFixture) holders(t *testing.T, code string) []string {
	t.Helper()
	rows, err := f.owner.Query(context.Background(),
		`SELECT r.code::text FROM workspace.role_permissions rp
		   JOIN workspace.roles r ON r.id = rp.role_id
		   JOIN registry.permissions p ON p.id = rp.permission_id
		  WHERE r.tenant_id = $1::uuid AND p.code = $2 ORDER BY r.code`, f.tenantID, code)
	if err != nil {
		t.Fatalf("read the holders of %s: %v", code, err)
	}
	held, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		t.Fatalf("read the holders of %s: %v", code, err)
	}
	return held
}

// revoke is an administrator taking code from role in Access control.
func (f choiceFixture) revoke(t *testing.T, role, code string) {
	t.Helper()
	tag, err := f.owner.Exec(context.Background(),
		`DELETE FROM workspace.role_permissions rp
		  USING workspace.roles r, registry.permissions p
		  WHERE rp.role_id = r.id AND rp.permission_id = p.id
		    AND r.tenant_id = $1::uuid AND r.code = $2 AND p.code = $3`, f.tenantID, role, code)
	if err != nil || tag.RowsAffected() != 1 {
		t.Fatalf("take %s from the %s role: %d rows, %v", code, role, tag.RowsAffected(), err)
	}
}

func (f choiceFixture) wantHolders(t *testing.T, code string, want ...string) {
	t.Helper()
	if got := f.holders(t, code); !slices.Equal(got, want) {
		t.Errorf("%s is held by %v, want %v", code, got, want)
	}
}

// A switched-off installation is upgraded in place by the sweep and stays
// switched off.
func TestAnUpgradeLeavesASwitchedOffAppSwitchedOff(t *testing.T) {
	f := newChoiceFixture(t)
	read := f.code("off.read")
	v1 := f.external("off", "1.0.0", []string{read})
	installer := appinstall.NewAppInstaller(f.app, nil, "1.0.0")
	f.publish(t, installer, v1)

	if err := installer.InstallApp(f.tenantCtx(), f.tenantID, v1.Slug, ""); err != nil {
		t.Fatalf("install: %v", err)
	}
	if err := installer.SetEnabled(f.tenantCtx(), f.tenantID, v1.Slug, "", false); err != nil {
		t.Fatalf("switch off: %v", err)
	}

	f.publish(t, installer, f.external("off", "1.1.0", []string{read}))
	f.sweep(t, installer, v1.ID)

	if got := f.installation(t, v1.ID); got.version != "1.1.0" || got.enabled || got.status != "disabled" {
		t.Fatalf("after the sweep the installation is %+v, want 1.1.0, switched off, disabled", got)
	}
}

// A dependency the organisation has switched off stays off when the app that
// needs it is upgraded. Since 2026-11-13 the base of a switched-on app cannot
// be switched off (refuseWhileNeeded), so the state is written the way older
// data has it. Installing the app again — an administrator's act — still
// switches both on.
func TestAnUpgradeLeavesASwitchedOffDependencySwitchedOff(t *testing.T) {
	f := newChoiceFixture(t)
	base := f.external("base", "1.0.0", nil)
	top := f.external("top", "1.0.0", nil, base.ID)
	installer := appinstall.NewAppInstaller(f.app, nil, "1.0.0")
	f.publish(t, installer, base, top)

	if err := installer.InstallApp(f.tenantCtx(), f.tenantID, top.Slug, ""); err != nil {
		t.Fatalf("install top with its dependency: %v", err)
	}
	if _, err := f.owner.Exec(context.Background(),
		`UPDATE workspace.app_installations SET enabled = FALSE, status = 'disabled'
		  WHERE tenant_id = $1::uuid AND app_id = $2`, f.tenantID, base.ID); err != nil {
		t.Fatalf("switch the dependency off: %v", err)
	}

	f.publish(t, installer, base, f.external("top", "1.1.0", nil, base.ID))
	f.sweep(t, installer, top.ID)

	if got := f.installation(t, base.ID); got.enabled || got.status != "disabled" {
		t.Fatalf("the upgrade switched the dependency back on: %+v", got)
	}
	if got := f.installation(t, top.ID); got.version != "1.1.0" || !got.enabled || got.status != "installed" {
		t.Fatalf("the upgraded app is %+v, want 1.1.0 and still switched on", got)
	}

	if err := installer.InstallApp(f.tenantCtx(), f.tenantID, top.Slug, ""); err != nil {
		t.Fatalf("install again: %v", err)
	}
	if got := f.installation(t, base.ID); !got.enabled || got.status != "installed" {
		t.Fatalf("installing on purpose did not switch the dependency on: %+v", got)
	}
}

// A first install grants every permission; an upgrade grants only what the new
// version adds, by the manifest of the version it leaves, so a grant an
// administrator took away stays away — through an administrator's upgrade and
// through the sweep.
func TestAnUpgradeGrantsOnlyWhatTheNewVersionAdds(t *testing.T) {
	f := newChoiceFixture(t)
	read, manage, reports := f.code("perm.read"), f.code("perm.manage"), f.code("perm.reports.read")
	v1 := f.external("perm", "1.0.0", []string{read, manage})
	installer := appinstall.NewAppInstaller(f.app, nil, "1.0.0")
	f.publish(t, installer, v1)

	if err := installer.InstallApp(f.tenantCtx(), f.tenantID, v1.Slug, ""); err != nil {
		t.Fatalf("install: %v", err)
	}
	f.wantHolders(t, read, "admin", "manager", "user")
	f.wantHolders(t, manage, "admin", "manager")

	f.revoke(t, "user", read)
	f.revoke(t, "admin", manage)

	// An administrator's upgrade to a version that adds a permission.
	f.publish(t, installer, f.external("perm", "1.1.0", []string{read, manage, reports}))
	if _, _, err := installer.UpgradeApp(f.tenantCtx(), f.tenantID, v1.Slug, ""); err != nil {
		t.Fatalf("upgrade: %v", err)
	}
	f.wantHolders(t, read, "admin", "manager")
	f.wantHolders(t, manage, "manager")
	f.wantHolders(t, reports, "admin", "manager", "user")

	// The sweep, to a version that asks for nothing more.
	f.revoke(t, "manager", reports)
	f.publish(t, installer, f.external("perm", "1.2.0", []string{read, manage, reports}))
	f.sweep(t, installer, v1.ID)
	f.wantHolders(t, read, "admin", "manager")
	f.wantHolders(t, manage, "manager")
	f.wantHolders(t, reports, "admin", "user")
}

// withTenant is the same fixture — the same codes and apps — for a second
// organisation.
func (f choiceFixture) withTenant(t *testing.T) choiceFixture {
	t.Helper()
	var tenantID string
	if err := f.owner.QueryRow(context.Background(),
		`INSERT INTO registry.tenants (slug, name) VALUES ($1, 'Upgrade choices too') RETURNING id::text`,
		"upch-"+f.stamp+"-b").Scan(&tenantID); err != nil {
		t.Fatalf("second tenant: %v", err)
	}
	t.Cleanup(func() {
		_, _ = f.owner.Exec(context.Background(), `DELETE FROM registry.tenants WHERE id = $1::uuid`, tenantID)
	})
	g := f
	g.tenantID = tenantID
	return g
}

// recorded is the type and the permission_codes of the latest event on the
// organisation's installation of appID; nil codes when it recorded none.
func (f choiceFixture) recorded(t *testing.T, appID string) (string, []string) {
	t.Helper()
	var eventType string
	var encoded []byte
	if err := f.owner.QueryRow(context.Background(),
		`SELECT e.event_type::text, e.details -> 'permission_codes'
		   FROM workspace.installation_events e
		   JOIN workspace.app_installations ai ON ai.id = e.installation_id
		  WHERE ai.tenant_id = $1::uuid AND ai.app_id = $2
		  ORDER BY e.created_at DESC, e.id DESC LIMIT 1`, f.tenantID, appID).Scan(&eventType, &encoded); err != nil {
		t.Fatalf("read the latest event of %s: %v", appID, err)
	}
	var codes []string
	if encoded != nil {
		if err := json.Unmarshal(encoded, &codes); err != nil {
			t.Fatalf("decode the recorded codes of %s: %v", appID, err)
		}
	}
	return eventType, codes
}

// forgetRecords is an installation made before permission_codes was recorded.
func (f choiceFixture) forgetRecords(t *testing.T, appID string) {
	t.Helper()
	if _, err := f.owner.Exec(context.Background(),
		`UPDATE workspace.installation_events e SET details = e.details - 'permission_codes'
		   FROM workspace.app_installations ai
		  WHERE ai.id = e.installation_id AND ai.tenant_id = $1::uuid AND ai.app_id = $2`,
		f.tenantID, appID); err != nil {
		t.Fatalf("forget the recorded codes of %s: %v", appID, err)
	}
}

// Every install and upgrade records the codes the app has at that version for
// that organisation, on the event it writes.
func TestInstallAndUpgradeRecordThePermissionCodes(t *testing.T) {
	f := newChoiceFixture(t)
	read, reports := f.code("rec.read"), f.code("rec.reports.read")
	v1 := f.external("rec", "1.0.0", []string{read})
	installer := appinstall.NewAppInstaller(f.app, nil, "1.0.0")
	f.publish(t, installer, v1)

	if err := installer.InstallApp(f.tenantCtx(), f.tenantID, v1.Slug, ""); err != nil {
		t.Fatalf("install: %v", err)
	}
	if kind, codes := f.recorded(t, v1.ID); kind != "installed" || !slices.Equal(codes, []string{read}) {
		t.Fatalf("the install recorded %s %v, want installed %v", kind, codes, []string{read})
	}

	f.publish(t, installer, f.external("rec", "1.1.0", []string{reports, read}))
	if _, _, err := installer.UpgradeApp(f.tenantCtx(), f.tenantID, v1.Slug, ""); err != nil {
		t.Fatalf("upgrade: %v", err)
	}
	want := slices.Sorted(slices.Values([]string{read, reports}))
	if kind, codes := f.recorded(t, v1.ID); kind != "upgraded" || !slices.Equal(codes, want) {
		t.Fatalf("the upgrade recorded %s %v, want upgraded %v", kind, codes, want)
	}
}

// A module's permissions are its compiled code's, and registry.permissions is
// every organisation's: the first organisation's upgrade registers the new
// code. Whether a code is new is still answered per organisation, so the
// second organisation's upgrade grants it too — and a code an organisation
// took from a role is not handed back to it.
func TestAModuleUpgradeGrantsItsNewCodeInEveryOrganisation(t *testing.T) {
	testModuleUpgradeInTwoOrganisations(t, false)
}

// The same for installations made before permission_codes was recorded: the
// codes some role of the organisation holds stand in for the record, once.
func TestAModuleUpgradeWithoutARecordGrantsItsNewCodeInEveryOrganisation(t *testing.T) {
	testModuleUpgradeInTwoOrganisations(t, true)
}

func testModuleUpgradeInTwoOrganisations(t *testing.T, beforeTheRecord bool) {
	f := newChoiceFixture(t)
	g := f.withTenant(t)
	read, export := f.code("mod.read"), f.code("mod.export.read")
	id := "io.test.upch" + f.stamp + ".mod"
	slug := "upch-mod-" + f.stamp
	moduleApp := func(version string) catalog.CatalogApp {
		return catalog.CatalogApp{
			ID: id, Slug: slug, Name: "Mod", Version: version, Visibility: "public",
			Manifest: catalog.Manifest{ID: id, Name: "Mod", Version: version, Platform: ">=1.0.0"},
		}
	}

	nexus.Register(choiceModule{id: id, version: "1.0.0", permissions: []nexus.PermissionDefinition{{Code: read, Name: read}}})
	installer := appinstall.NewAppInstaller(f.app, nil, "1.0.0")
	f.publish(t, installer, moduleApp("1.0.0"))
	for _, org := range []choiceFixture{f, g} {
		if err := installer.InstallApp(org.tenantCtx(), org.tenantID, slug, ""); err != nil {
			t.Fatalf("install: %v", err)
		}
		org.wantHolders(t, read, "admin", "manager", "user")
		if beforeTheRecord {
			org.forgetRecords(t, id)
		}
	}
	f.revoke(t, "user", read)

	// The new binary's module, which adds a permission. The first
	// organisation's administrator upgrades, registering the new code; the
	// sweep then upgrades the second.
	nexus.Register(choiceModule{id: id, version: "1.1.0", permissions: []nexus.PermissionDefinition{
		{Code: read, Name: read}, {Code: export, Name: export},
	}})
	f.publish(t, installer, moduleApp("1.1.0"))
	if _, _, err := installer.UpgradeApp(f.tenantCtx(), f.tenantID, slug, ""); err != nil {
		t.Fatalf("upgrade the first organisation: %v", err)
	}
	g.sweep(t, installer, id)

	f.wantHolders(t, read, "admin", "manager")
	f.wantHolders(t, export, "admin", "manager", "user")
	g.wantHolders(t, read, "admin", "manager", "user")
	g.wantHolders(t, export, "admin", "manager", "user")

	want := slices.Sorted(slices.Values([]string{read, export}))
	for _, org := range []choiceFixture{f, g} {
		if kind, codes := org.recorded(t, id); kind != "upgraded" || !slices.Equal(codes, want) {
			t.Errorf("the upgrade recorded %s %v, want upgraded %v", kind, codes, want)
		}
	}
}

// choiceModule is a compiled module with nothing but permissions.
type choiceModule struct {
	id, version string
	permissions []nexus.PermissionDefinition
}

func (m choiceModule) ID() string                                                 { return m.id }
func (m choiceModule) Name() string                                               { return m.id }
func (m choiceModule) Version() string                                            { return m.version }
func (m choiceModule) Dependencies() []nexus.Dependency                           { return nil }
func (m choiceModule) Permissions() []nexus.PermissionDefinition                  { return m.permissions }
func (m choiceModule) Menus() []nexus.MenuDefinition                              { return nil }
func (m choiceModule) RegisterRoutes(chi.Router, func(http.Handler) http.Handler) {}
