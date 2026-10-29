package tenants

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
)

// The console's half of the allowed apps (apps.go): what it writes, what it
// refuses, and what it records. Through optest's guarded pool, so the writes
// are the operator role's, under 00165's operator_write.

func appsCatalogue(string) []CatalogApp {
	return []CatalogApp{
		{ID: "io.test.crm", Slug: "crm", Name: "CRM"},
		{ID: "io.test.org", Slug: "org", Name: "Org", Default: true},
	}
}

func readAccessRow(t *testing.T, ctx context.Context, service *Service, tenantID string) (bool, []string) {
	t.Helper()
	access, err := service.GetAppAccess(ctx, tenantID, "mn")
	if err != nil {
		t.Fatalf("read the allowed apps: %v", err)
	}
	return access.All, access.Allowed
}

func TestAllowedAppsAreSetReadAndRecorded(t *testing.T) {
	pool := optest.Pool(t)
	var told []string
	service := New(operator.New(pool), Deps{DB: pool, OrganisationApps: appsCatalogue,
		TenantChanged: func(id string) { told = append(told, id) }})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	sess := optest.Session(account)
	tenantID, _ := optest.Tenant(t, pool)
	ctx := context.Background()

	if all, _ := readAccessRow(t, ctx, service, tenantID); !all {
		t.Fatal("a new organisation is not allowed every app")
	}

	// Slugs and ids both name an app; the row keeps ids.
	if err := service.SetAppAccess(ctx, sess, tenantID, false, []string{"crm", "io.test.crm"}, "group only"); err != nil {
		t.Fatalf("set: %v", err)
	}
	all, allowed := readAccessRow(t, ctx, service, tenantID)
	if all || !slices.Equal(allowed, []string{"io.test.crm"}) {
		t.Fatalf("after set: all=%v allowed=%v, want the crm id alone", all, allowed)
	}
	access, _ := service.GetAppAccess(ctx, tenantID, "mn")
	for _, app := range access.Apps {
		if app.Allowed != (app.ID == "io.test.crm") {
			t.Errorf("%s drawn allowed=%v", app.ID, app.Allowed)
		}
	}
	if !slices.Contains(told, tenantID) {
		t.Error("changing the allowed apps did not invalidate the organisation's caches")
	}
	if optest.AuditCount(t, pool, account.ID, "tenant.apps.allow") != 1 {
		t.Error("the change has no audit row")
	}

	// An empty list is a list: nothing is allowed.
	if err := service.SetAppAccess(ctx, sess, tenantID, false, nil, "nothing"); err != nil {
		t.Fatalf("set empty: %v", err)
	}
	if all, allowed := readAccessRow(t, ctx, service, tenantID); all || len(allowed) != 0 {
		t.Fatalf("after an empty list: all=%v allowed=%v", all, allowed)
	}

	if err := service.SetAppAccess(ctx, sess, tenantID, true, nil, "everything again"); err != nil {
		t.Fatalf("set all: %v", err)
	}
	if all, _ := readAccessRow(t, ctx, service, tenantID); !all {
		t.Fatal("allowing every app again left a list behind")
	}
}

func TestAllowedAppsRefuseWhatTheDeploymentDoesNotOffer(t *testing.T) {
	pool := optest.Pool(t)
	service := New(operator.New(pool), Deps{DB: pool, OrganisationApps: appsCatalogue})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	tenantID, _ := optest.Tenant(t, pool)

	err := service.SetAppAccess(context.Background(), optest.Session(account), tenantID, false, []string{"nope"}, "typo")
	if !errors.Is(err, ErrUnknownApp) {
		t.Fatalf("an unknown app answered %v, want ErrUnknownApp", err)
	}
	if _, err := service.GetAppAccess(context.Background(), "00000000-0000-0000-0000-000000000000", "mn"); !errors.Is(err, operator.ErrTenantNotFound) {
		t.Fatalf("an unknown organisation answered %v", err)
	}
}

// Opening an organisation with a list writes it before the apps are installed,
// so the installer already knows what is allowed.
func TestOpeningAnOrganisationWithAllowedApps(t *testing.T) {
	pool := optest.Pool(t)
	installer := &fakeInstaller{}
	service := New(operator.New(pool), Deps{DB: pool, Installer: installer, OrganisationApps: appsCatalogue})
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	home, _ := optest.Tenant(t, pool)
	slug := fmt.Sprintf("allowed-%d", time.Now().UnixNano())
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.tenants WHERE slug = $1`, slug) })

	allowed := []string{"org"}
	created, err := service.CreateTenant(operator.Scoped(context.Background()), optest.Session(account), NewTenant{
		Name: "Allowed", Slug: slug, Apps: []string{"org"}, AllowedApps: &allowed,
		AdminUserID: verifiedUser(t, pool, home), Reason: "a group company",
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if all, ids := readAccessRow(t, context.Background(), service, created.ID); all || !slices.Equal(ids, []string{"io.test.org"}) {
		t.Fatalf("the new organisation's list: all=%v allowed=%v", all, ids)
	}

	unknown := []string{"nope"}
	_, err = service.CreateTenant(operator.Scoped(context.Background()), optest.Session(account), NewTenant{
		Name: "Refused", Slug: slug + "-x", AllowedApps: &unknown,
		AdminUserID: verifiedUser(t, pool, home), Reason: "typo",
	})
	if !errors.Is(err, ErrUnknownApp) {
		t.Fatalf("opening with an unknown app answered %v, want ErrUnknownApp", err)
	}
}
