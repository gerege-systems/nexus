package appinstall_test

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/workspace/appinstall"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
)

// Who may use an app (registry.app_audience, 00174), as the console writes it.
//
//	TEST_DATABASE_URL=postgres://... go test ./internal/workspace/appinstall/ -run Audience

func setAudience(t *testing.T, f allowedFixture, appID string, tenants, users []string) {
	t.Helper()
	if tenants == nil {
		tenants = []string{}
	}
	if users == nil {
		users = []string{}
	}
	if _, err := f.pool.Exec(context.Background(),
		`INSERT INTO registry.app_audience (app_id, tenant_ids, user_ids) VALUES ($1, $2::uuid[], $3::uuid[])
		 ON CONFLICT (app_id) DO UPDATE SET tenant_ids = EXCLUDED.tenant_ids, user_ids = EXCLUDED.user_ids`,
		appID, tenants, users); err != nil {
		t.Fatalf("audience: %v", err)
	}
	t.Cleanup(func() {
		_, _ = f.pool.Exec(context.Background(), `DELETE FROM registry.app_audience WHERE app_id = $1`, appID)
	})
	f.handlers.ForgetGates()
}

// An app kept to other organisations is closed to this one — the store, the
// install, the gate and the menu — and listing this one opens it again.
func TestAudienceClosesAnAppToAnOrganisationNotListed(t *testing.T) {
	f := newAllowedFixture(t)
	if err := f.installer.InstallApp(f.tenantCtx(), f.tenantID, "organisation", ""); err != nil {
		t.Fatalf("install: %v", err)
	}

	setAudience(t, f, defaultAppID, nil, nil)
	if f.gateOpen(t) {
		t.Fatal("the gate is open on an app kept from this organisation")
	}
	if ids := f.enabledApps(t); slices.Contains(ids, defaultAppID) {
		t.Fatalf("the menu lists an app kept from this organisation: %v", ids)
	}
	if slugs := f.storeSlugs(t); slices.Contains(slugs, "organisation") {
		t.Fatalf("the store offers an app kept from this organisation: %v", slugs)
	}
	if err := f.installer.SetEnabled(f.tenantCtx(), f.tenantID, "organisation", "", true); !errors.Is(err, appinstall.ErrAppNotAllowed) {
		t.Fatalf("enable = %v, want ErrAppNotAllowed", err)
	}

	setAudience(t, f, defaultAppID, []string{f.tenantID}, nil)
	if !f.gateOpen(t) {
		t.Fatal("the gate is closed on an app opened to this organisation")
	}
}

// A person-surface app kept to one person: the other neither sees it nor
// installs it, and one installed before it was closed stops counting.
func TestAudienceClosesAPersonAppToAPersonNotListed(t *testing.T) {
	pool := guardedPool(t)
	audit.UseDatabase(pool)
	t.Cleanup(func() { audit.UseDatabase(nil) })
	ctx := context.Background()

	stamp := time.Now().UnixNano()
	id := fmt.Sprintf("mn.test.audience.%d", stamp)
	app := catalog.CatalogApp{
		ID: id, Slug: fmt.Sprintf("audience-%d", stamp), Name: "Audience", Version: "1.0.0", Visibility: "public",
		Manifest: catalog.Manifest{
			ID: id, Name: "Audience", Version: "1.0.0", Type: catalog.TypeExternal, Surfaces: []string{catalog.SurfacePerson},
			External: &catalog.ExternalSpec{LaunchURL: "https://audience.test/launch"},
		},
	}
	ai := appinstall.NewAppInstaller(pool, []catalog.CatalogApp{app}, "1.0.0")
	if err := ai.SyncCatalog(ctx); err != nil {
		t.Fatalf("sync: %v", err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO registry.local_apps (app_id, kind) VALUES ($1, 'organisation')`, id); err != nil {
		t.Fatalf("local: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.app_audience WHERE app_id = $1`, id)
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.apps WHERE id = $1`, id)
	})
	var listed, other string
	for _, into := range []*string{&listed, &other} {
		if err := pool.QueryRow(ctx, `INSERT INTO registry.users (email, password_hash, name) VALUES ($1, 'x', 'Person')
			 RETURNING id::text`, fmt.Sprintf("audience-%d-%p@audience.test", stamp, into)).Scan(into); err != nil {
			t.Fatalf("person: %v", err)
		}
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id = ANY($1::uuid[])`, []string{listed, other})
	})
	// Installed before the console closed it.
	if err := ai.InstallForPerson(personCtx(other), other, app.Slug, ""); err != nil {
		t.Fatalf("install before closing: %v", err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO registry.app_audience (app_id, user_ids) VALUES ($1, $2::uuid[])`,
		id, []string{listed}); err != nil {
		t.Fatalf("audience: %v", err)
	}

	apps, err := ai.ListForPerson(personCtx(other), other, true)
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if slices.ContainsFunc(apps, func(a appinstall.PersonApp) bool { return a.ID == id }) {
		t.Fatal("the store lists an app kept from this person")
	}
	if ids, err := ai.GetEnabledAppIDsForPerson(personCtx(other), other); err != nil || slices.Contains(ids, id) {
		t.Fatalf("the menu's apps = %v, %v; an app kept from this person is not among them", ids, err)
	}
	if err := ai.SetEnabledForPerson(personCtx(other), other, app.Slug, true, ""); !errors.Is(err, appinstall.ErrAppClosedToPerson) {
		t.Fatalf("enable = %v, want ErrAppClosedToPerson", err)
	}
	if err := ai.InstallForPerson(personCtx(listed), listed, app.Slug, ""); err != nil {
		t.Fatalf("the listed person could not install: %v", err)
	}
}
