package appinstall

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gerege-systems/nexus/backend/pkg/catalog"

	"github.com/gerege-systems/nexus/backend/internal/platform/appid"
	"github.com/gerege-systems/nexus/backend/internal/platform/dbguard"
	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// DefaultApps are installed for every tenant that has never had them.
//
// A distribution's decision, set through platform.Options.DefaultApps. It used
// to be a literal naming this repository's own apps, which stopped being
// possible the moment the last of them moved out: a deployment could carry an
// app every tenant should have and no way to say so.
//
// Empty until a distribution says otherwise, and empty is an ordinary answer —
// a platform with no apps of its own installs none. Note what empty also
// switches off: the catalogue-staleness refusal in internal/console's
// VerifyCatalogVersions is written against this list, so a deployment that
// declares nothing here is a deployment where a catalogue older than the
// binary is accepted whole.
//
// A default app should be one this binary carries, but nothing checks that at
// startup: VerifyCatalogVersions asks only whether the catalogue names the id,
// and it skips any id with no compiled module by design. An id with a
// catalogue entry and no module boots clean and then fails once per tenant,
// for ever, inside EnsureDefaultApps.
//
// Uninstalling one is a gate, not a deletion: SetEnabled(false) leaves the
// installation row in place, which is also what keeps EnsureDefaultApps from
// putting back what somebody has just removed.
//
// It is a list rather than a flag in the manifest, because a third party
// publishing an app that installs itself everywhere is not a thing this store
// should be able to express.
var DefaultApps []string

// DefaultPersonApps are a distribution's person-surface apps, installed for
// every person on their first read; set through
// platform.Options.DefaultPersonApps. The core has none, and a person has no
// store to add more: an id the catalogue does not name is skipped.
var DefaultPersonApps []string

func isPersonDefault(id string) bool { return slices.Contains(DefaultPersonApps, id) || IsCore(id) }

// CoreApps are a platform's core apps: local apps (docs/APPS.md) that every
// tenant has — every organisation and every person's home — as if it had
// installed them. The same sweeps as the defaults install them
// (EnsureDefaultApps, ensurePersonDefaults), with two differences: the
// console's allowed list and a removal do not keep one out (a core app found
// switched off is switched back on), and no administrator may switch one off
// or remove it (ErrCoreApp). A platform's decision, set through
// platform.Options.CoreApps or by the code that registers its local app: an
// App Store app cannot make itself core, for the reason DefaultApps is a list.
var CoreApps []string

// IsCore reports whether appID is one of the platform's core apps.
func IsCore(appID string) bool { return slices.Contains(coreIDs(), appID) }

// ErrCoreApp refuses switching off or removing a core app.
var ErrCoreApp = errors.New("a core app is every workspace's: it cannot be switched off or removed")

// DefaultSandboxApps are installed in every person's sandbox organisation
// (internal/workspace/person/sandbox.go) when it is opened; set through
// platform.Options.DefaultSandboxApps. A sandbox is where somebody without a
// legal entity tries a distribution's developer apps, so it arrives with them
// rather than with an empty store the person would first have to understand.
//
// Unlike DefaultApps this is checked at startup against the compiled modules
// (VerifyCatalogVersions): the install happens while the person waits, and an
// id nothing can serve would fail there every time.
var DefaultSandboxApps []string

// EnsureSandboxApps installs every DefaultSandboxApps app the sandbox has never
// had. Called on every open, so a sandbox whose first install failed gets it
// the next time its owner asks; an app the owner removed keeps its row and is
// not put back. The caller passes a platform-path context: the person's own
// session stands in their home, not in the sandbox.
func (ai *AppInstaller) EnsureSandboxApps(ctx context.Context, tenantID, userID string) error {
	var errs []error
	for _, appID := range DefaultSandboxApps {
		app, known := ai.GetAppByID(appID)
		if !known {
			errs = append(errs, fmt.Errorf("%w: %s", ErrAppNotFound, appID))
			continue
		}
		var had bool
		if err := ai.db.QueryRow(ctx,
			`SELECT EXISTS (SELECT 1 FROM workspace.app_installations WHERE tenant_id = $1::uuid AND app_id = $2)`,
			tenantID, app.ID).Scan(&had); err != nil {
			errs = append(errs, fmt.Errorf("read %s's installation: %w", app.ID, err))
			continue
		}
		if had {
			continue
		}
		if err := ai.InstallApp(ctx, tenantID, app.Slug, userID); err != nil {
			errs = append(errs, fmt.Errorf("install %s: %w", app.ID, err))
		}
	}
	return errors.Join(errs...)
}

// ErrAppNotFound is returned when a slug names no app in the catalogue.
//
// It is a sentinel because it is the one installation failure that is the
// caller's mistake rather than this deployment's: everything else — a missing
// module, an unresolvable dependency, a database that will not take the row —
// is an operator's problem, and telling a browser about it in detail only
// describes the inside of the server to whoever asked.
var ErrAppNotFound = errors.New("app not found in the store catalog")

// ErrNotInstalled is returned when an operation addresses an installation this
// tenant does not have.
var ErrNotInstalled = errors.New("app is not installed for this tenant")

// ErrAlreadyCurrent is returned when an upgrade is asked for and there is
// nothing to move to. It is a refusal rather than a silent success: a store
// that answered "upgraded" here would keep offering the button.
var ErrAlreadyCurrent = errors.New("the installed version is already the catalog version")

type AppInstaller struct {
	db              *pgxpool.Pool
	platformVersion string

	// The catalogue is no longer fixed for the life of the process: with a
	// registry configured, a background sync replaces it while requests are
	// being served. Every read goes through the lock — a slice header swapped
	// under a ranging goroutine is a data race, and this one would be reading
	// the list that decides what a tenant may install.
	mu      sync.RWMutex
	catalog []catalog.CatalogApp

	// locks is where AutoUpdate pins the connection its advisory lock lives on
	// for the whole sweep: the process's job pool, once UseLockPool is called.
	// Unset — a test or tool that builds an installer directly — it is db.
	locks atomic.Pointer[pgxpool.Pool]

	// isolation is what apps.isolation = warn let through (isolation.go).
	isolation isolationWarnings
}

// UseLockPool moves the connection AutoUpdate holds for a whole sweep onto
// pool, the process's job pool, so the sweep does not keep a request-pool
// connection while it works. The sweep's own queries stay on db.
func (ai *AppInstaller) UseLockPool(pool *pgxpool.Pool) { ai.locks.Store(pool) }

// lockPool is the pool AutoUpdate takes its lock connection from.
func (ai *AppInstaller) lockPool() *pgxpool.Pool {
	if pool := ai.locks.Load(); pool != nil {
		return pool
	}
	return ai.db
}

func NewAppInstaller(db *pgxpool.Pool, apps []catalog.CatalogApp, platformVersion string) *AppInstaller {
	return &AppInstaller{
		db:              db,
		catalog:         apps,
		platformVersion: platformVersion,
	}
}

// SetCatalog replaces the catalogue this installer works from.
//
// Installations already written are untouched: what a tenant has installed is a
// database row, and this only changes what the store offers and what an upgrade
// would move to.
func (ai *AppInstaller) SetCatalog(apps []catalog.CatalogApp) {
	ai.mu.Lock()
	ai.catalog = apps
	ai.mu.Unlock()
}

// GetCatalog is a copy of the catalogue: callers may append to it.
func (ai *AppInstaller) GetCatalog() []catalog.CatalogApp {
	ai.mu.RLock()
	defer ai.mu.RUnlock()
	return slices.Clone(ai.catalog)
}

// GetAppBySlug also answers to the slug an app used to have.
//
// The slug is what a store URL carries — /store/apps/{slug}/install — so a
// script or a bookmark written before a rename would otherwise get a 404 that
// reads as "this deployment does not have that app".
//
// DEPRECATED: the fallback, not the method — remove in vNEXT with appcatalog's
// rename table.
func (ai *AppInstaller) GetAppBySlug(slug string) (catalog.CatalogApp, bool) {
	current := appid.ResolveAppSlug(slug)
	for _, app := range ai.GetCatalog() {
		if app.Slug == current {
			return app, true
		}
	}
	return catalog.CatalogApp{}, false
}

// GetAppByID also answers to the id an app used to have — an installation row
// written before the migration ran, or a manifest from a registry that has not
// republished.
//
// DEPRECATED: the fallback, not the method — remove in vNEXT.
func (ai *AppInstaller) GetAppByID(id string) (catalog.CatalogApp, bool) {
	current := appid.ResolveAppID(id)
	for _, app := range ai.GetCatalog() {
		if app.ID == current {
			return app, true
		}
	}
	return catalog.CatalogApp{}, false
}

// InstallApp handles recursive dependency resolution and tenant installation.
func (ai *AppInstaller) InstallApp(ctx context.Context, tenantID, appSlug, userID string) error {
	targetApp, ok := ai.GetAppBySlug(appSlug)
	// An app with no organisation surface is not one an organisation has, the
	// store's own rule (HandleGetStoreApp): a person's app goes in their home,
	// through the person store, and posting its slug here is not a second door.
	if !ok || !targetApp.Manifest.HasSurface(catalog.SurfaceWorkspace) {
		return fmt.Errorf("%w: %s", ErrAppNotFound, appSlug)
	}
	// Only the app asked for: its dependencies come with it, the way the
	// operator who added it to the store expects.
	if err := ai.requireLocal(ctx, targetApp.ID, ErrAppNotFound); err != nil {
		return err
	}

	if err := ai.installOrUpgrade(ctx, tenantID, appSlug, userID); err != nil {
		return err
	}

	audit.Record(ctx, tenantID, userID, "app.install", targetApp.ID, map[string]any{
		"app_slug": targetApp.Slug,
		"version":  targetApp.Version,
	})

	ai.syncPackages(ctx)
	return nil
}

// installOrUpgrade is the transaction both installing and upgrading run.
//
// They are the same work — resolve the dependency order, write or move every
// installation row in it, grant the permissions, record what happened — and
// differ only in what they refuse beforehand and what they write to the audit
// trail afterwards.
//
// This is the install run: every app in the order ends up switched on and
// holding all of its permissions, which is what an administrator installing
// an app (or the default sweep putting one in) asks for.
func (ai *AppInstaller) installOrUpgrade(ctx context.Context, tenantID, appSlug, userID string) error {
	return ai.installOrUpgradeWith(ctx, tenantID, appSlug, userID, installRun{})
}

// upgradeInstallation is the upgrade run AutoUpdate makes: installOrUpgrade
// without changing any of the organisation's choices (installRun.upgrade).
func (ai *AppInstaller) upgradeInstallation(ctx context.Context, tenantID, appSlug, userID string) error {
	return ai.installOrUpgradeWith(ctx, tenantID, appSlug, userID, installRun{upgrade: true})
}

// installRun is what one installOrUpgradeWith run does beyond the work every
// run shares.
type installRun struct {
	// movePin: a version pin on the app asked for moves to the version it is
	// taken to, in the statement that moves the version (UpgradeApp). The apps
	// that come along as its dependencies keep whatever pin they had.
	movePin bool

	// upgrade: the run moves installations, it does not put anything in, so
	// it changes none of the organisation's choices. The choice is the app
	// asked for's: switched off, it is moved to the new version and stays
	// switched off, its dependencies are left as they are, and a dependency
	// the new version gained that the organisation has no row for is put in
	// switched off. Switched on, it stays on and so does what it needs: a
	// dependency it finds switched off is switched on (and the event says
	// so), because an app running on a base the gate closes is the state
	// refuseWhileNeeded exists to forbid, and a gained dependency is put in
	// switched on. And of an installed app's permissions, only the codes the
	// version it leaves did not have are handed to the admin and default roles
	// (newPermissionCodes): a grant an administrator took away stays away.
	//
	// Without it (an install, InstallApp and the default sweeps) every app in
	// the order is switched on and every permission granted, as an
	// administrator installing or reinstalling an app expects.
	upgrade bool
}

// installOrUpgradeWith is installOrUpgrade, run as run says.
func (ai *AppInstaller) installOrUpgradeWith(ctx context.Context, tenantID, appSlug, userID string, run installRun) error {
	targetApp, ok := ai.GetAppBySlug(appSlug)
	if !ok {
		return fmt.Errorf("%w: %s", ErrAppNotFound, appSlug)
	}

	// Build dependency graph from catalog
	available := ai.GetCatalog()
	manifests := make([]catalog.Manifest, 0, len(available))
	for _, app := range available {
		manifests = append(manifests, app.Manifest)
	}
	graph := NewDependencyGraph(manifests)

	installOrderIDs, err := graph.ResolveInstallOrder(targetApp.ID)
	if err != nil {
		return fmt.Errorf("dependency resolution failed: %w", err)
	}

	// Install, upgrade, the default sweep and the console's new organisation
	// all come through here, so this is the one place the console's list of
	// allowed apps has to be asked (allowed.go).
	if err := ai.requireAllowed(ctx, tenantID, installOrderIDs...); err != nil {
		return err
	}

	// Verify all modules in install order are compiled into binary. An external
	// app has no Go module by definition — it is somebody else's running service
	// — so requiring one would make the whole category uninstallable.
	for _, appID := range installOrderIDs {
		app, ok := ai.GetAppByID(appID)
		if ok && !app.Manifest.IsCompiled() {
			continue
		}
		if err := nexus.VerifyModuleExists(appID); err != nil {
			return fmt.Errorf("compile-time module missing for %s: %w", appID, err)
		}
	}

	// A module's own schema, before anything claims the app is installed. See
	// runModuleMigrations for why this is outside the transaction below.
	for _, appID := range installOrderIDs {
		if err := ai.runModuleMigrations(ctx, appID); err != nil {
			return err
		}
	}

	// The permissions every app in the order declares, into the registry every
	// organisation shares — on the platform path and before the transaction,
	// for the reason registerAppPermissions gives. The transaction below only
	// hands them to this tenant's roles.
	for _, appID := range installOrderIDs {
		app, _ := ai.GetAppByID(appID)
		if err := registerAppPermissions(dbguard.OnPlatformPath(ctx), ai.db, app); err != nil {
			return err
		}
	}

	tx, err := ai.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin transaction: %w", err)
	}
	defer func() {
		_ = tx.Rollback(ctx)
	}()

	// The tenant's administrator role is the same row for every permission of
	// every app in this order, so it is resolved once. It used to be queried
	// again inside the permission loop — eight apps' worth of permissions meant
	// eight times as many round trips for an answer that cannot change inside a
	// transaction. A tenant with no admin role is not an error: the grant below
	// is skipped and the permission still exists for the role editor to hand out.
	var adminRoleID string
	if err := tx.QueryRow(ctx,
		`SELECT id FROM workspace.roles WHERE tenant_id = $1 AND code = 'admin'`, tenantID).Scan(&adminRoleID); err != nil {
		adminRoleID = ""
	}

	// Whether the app asked for is switched on: on an upgrade, that is the
	// organisation's choice for the whole order (installRun.upgrade). An
	// install switches everything on, and an upgrade of an app with no row
	// yet is an install of it.
	targetOn := true
	if run.upgrade {
		err := tx.QueryRow(ctx,
			`SELECT enabled FROM workspace.app_installations WHERE tenant_id = $1::uuid AND app_id = $2::varchar`,
			tenantID, targetApp.ID).Scan(&targetOn)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("read whether %s is switched on: %w", targetApp.ID, err)
		}
	}

	// Install apps in topological order (dependencies first)
	for _, appID := range installOrderIDs {
		app, _ := ai.GetAppByID(appID)

		// Check if already installed, and on which version: an installation
		// that stays behind the catalogue is what "update" has to move, so the
		// version it was on is read before it is overwritten.
		var existingID, previousVersion string
		var wasOn bool
		err := tx.QueryRow(ctx,
			`SELECT id, installed_version, enabled FROM workspace.app_installations WHERE tenant_id = $1 AND app_id = $2`,
			tenantID, app.ID).Scan(&existingID, &previousVersion, &wasOn)

		now := time.Now()
		var installID string
		upgradedFrom := ""
		// nil grants every permission the app declares; an upgrade of an
		// installation the organisation already has narrows it below.
		var grantOnly map[string]bool
		// switchedOn: this run switched on an installation it found off.
		switchedOn := false

		if err != nil {
			// Not installed yet — insert installation. Switched on, unless
			// this is an upgrade of an app the organisation switched off: the
			// dependency its new version gained comes in switched off too.
			// Its permissions are granted all the same, as every switched-off
			// installation holds its grants (switching off revokes nothing,
			// switching on grants nothing), so switching it on later works.
			status := "installed"
			if !targetOn {
				status = "disabled"
			}
			installID = uuid.New().String()
			_, err = tx.Exec(ctx,
				`INSERT INTO workspace.app_installations (id, tenant_id, app_id, installed_version, status, enabled, installed_at, updated_at)
				 VALUES ($1, $2, $3, $4, $7::varchar, $8::boolean, $5, $6)`,
				installID, tenantID, app.ID, app.Version, now, now, status, targetOn)
			if err != nil {
				return fmt.Errorf("insert app installation for %s: %w", app.ID, err)
			}
		} else {
			installID = existingID
			// installed_version moves with the catalogue. It used to be left
			// alone here, so a tenant that reinstalled an app the catalogue had
			// carried to 1.1.0 was still recorded as running 1.0.0 for ever —
			// and nothing could tell an out-of-date installation from a current
			// one.
			//
			// The pin, when it is to move, moves here: written after this
			// transaction committed, as it used to be, a failure between the
			// two left the installation on the new version and pinned to the
			// old one.
			//
			// An upgrade leaves enabled and status as the organisation set
			// them on the app asked for, and on its dependencies while that
			// app is switched off: it used to switch every app in the order
			// back on, so an app an administrator had switched off came back
			// the next time its publisher released a version. A dependency of
			// a switched-on app is switched on (installRun.upgrade).
			keep := run.upgrade && (app.ID == targetApp.ID || !targetOn)
			switchedOn = !keep && !wasOn
			_, err = tx.Exec(ctx,
				`UPDATE workspace.app_installations
				    SET status = CASE WHEN $5::boolean THEN status ELSE 'installed' END,
				        enabled = CASE WHEN $5::boolean THEN enabled ELSE TRUE END,
				        installed_version = $1::varchar,
				        pinned_version = CASE WHEN $4::boolean AND pinned_version IS NOT NULL
				                              THEN $1::varchar ELSE pinned_version END,
				        updated_at = $2
				  WHERE id = $3`, app.Version, now, installID, run.movePin && app.ID == targetApp.ID, keep)
			if err != nil {
				return fmt.Errorf("update app installation for %s: %w", app.ID, err)
			}
			if previousVersion != app.Version {
				upgradedFrom = previousVersion
			}
			if run.upgrade {
				// Read before this run's event is recorded below: the codes the
				// installation's previous install or upgrade recorded are what
				// it is leaving.
				grantOnly, err = newPermissionCodes(ctx, tx, tenantID, installID, app, previousVersion)
				if err != nil {
					return err
				}
			}
		}

		if err := ai.grantAppPermissions(ctx, tx, tenantID, adminRoleID, app, grantOnly); err != nil {
			return err
		}

		// The roles the app suggests (nexus.RoleTemplate), each placed once:
		// read what this installation had before its event is recorded below.
		templates, err := appRoleTemplates(app)
		if err != nil {
			return err
		}
		hadRoles, err := recordedRoleCodes(ctx, tx, installID)
		if err != nil {
			return err
		}
		if err := seedAppRoles(ctx, tx, tenantID, templates, hadRoles, grantOnly); err != nil {
			return err
		}

		// Log installation event. A version that moved is recorded as an
		// upgrade rather than as another install, so the trail answers "when did
		// this tenant leave 1.0.0" without diffing timestamps.
		//
		// Either carries permission_codes: every code the app has at this
		// version that is not root-only, for this organisation. The next
		// upgrade of this installation diffs against it (newPermissionCodes),
		// so a code is new to an organisation by what that organisation had —
		// not by what registry.permissions, which every organisation shares,
		// already held. An installation this run found switched off and
		// switched on says so (switched_on).
		codes, err := permissionCodes(app)
		if err != nil {
			return err
		}
		eventType, details := "installed", map[string]any{
			"version": app.Version, "user_id": userID, "permission_codes": codes,
			"role_codes": roleTemplateCodes(templates),
		}
		if upgradedFrom != "" {
			eventType = "upgraded"
			details = map[string]any{
				"from": upgradedFrom, "to": app.Version, "user_id": userID, "permission_codes": codes,
				"role_codes": roleTemplateCodes(templates),
			}
		}
		if switchedOn {
			details["switched_on"] = true
		}
		if err := recordInstallationEvent(ctx, tx, installID, eventType, details); err != nil {
			return err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit install transaction: %w", err)
	}

	return nil
}
