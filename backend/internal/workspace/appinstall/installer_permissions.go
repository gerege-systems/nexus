package appinstall

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/pkg/catalog"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// appPermissions is what an app asks for, each definition checked.
//
// Where the permissions come from follows what the app is. A module's are read
// from the compiled module, which is the code that will enforce them; an
// external app has no code here, so its manifest is the only statement of what
// it asks for — and the manifest arrived signed by the registry.
func appPermissions(app catalog.CatalogApp) ([]nexus.PermissionDefinition, error) {
	permissions := app.Manifest.Permissions
	if app.Manifest.IsCompiled() {
		// Get returning !ok used to fall through to a nil-interface method
		// call and panic the request.
		mod, ok := nexus.Get(app.ID)
		if !ok {
			return nil, fmt.Errorf("compile-time module missing for %s", app.ID)
		}
		permissions = mod.Permissions()
	}
	for _, perm := range permissions {
		// Refused before anything is written. A definition that is both
		// AdminOnly and asks for default roles, or that names a role that does
		// not exist, is a statement its author believes and the platform cannot
		// keep — and the failure it would otherwise produce is a permission
		// quietly reaching more people or fewer than intended.
		if err := perm.Validate(); err != nil {
			return nil, fmt.Errorf("app %s: %w", app.ID, err)
		}
	}
	return permissions, nil
}

// permissionWriter is the pool on the platform path, or a test's transaction.
type permissionWriter interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

// registerAppPermissions writes an app's permissions into the registry every
// organisation shares.
//
// Before the installation's transaction and on the platform path, for the
// reason the module's own schema is (runModuleMigrations): registry.permissions
// is the deployment's, not the installing tenant's — one row per code, read by
// every organisation's role editor, its root_only deciding for all of them. The
// tenant role only reads it (00209); a session bound to one organisation that
// could insert or flip root_only would be deciding for every other. A failed
// install leaves the rows behind, which is the state a second tenant installing
// the app finds anyway.
func registerAppPermissions(ctx context.Context, db permissionWriter, app catalog.CatalogApp) error {
	permissions, err := appPermissions(app)
	if err != nil {
		return err
	}
	for _, perm := range permissions {
		// root_only follows the module's current declaration: a permission an
		// app has since made root's must stop being anybody else's.
		permID := uuid.New().String()
		if _, err := db.Exec(ctx,
			`INSERT INTO registry.permissions (id, code, name, description, root_only)
			 VALUES ($1, $2, $3, $4, $5)
			 ON CONFLICT (code) DO UPDATE SET root_only = EXCLUDED.root_only
			 WHERE registry.permissions.root_only IS DISTINCT FROM EXCLUDED.root_only`,
			permID, perm.Code, perm.Name, perm.Description, perm.RootOnly); err != nil {
			return fmt.Errorf("register permission %s for %s: %w", perm.Code, app.ID, err)
		}
	}
	return nil
}

// grantAppPermissions hands an app's permissions, which registerAppPermissions
// has written, to the tenant's default roles.
//
// Every statement here is now checked. They used to be written `_, _ =`, so a
// tenant could finish an installation with none of the app's permissions
// granted and be told it had succeeded — the app then appeared installed and
// refused every request behind it.
func (ai *AppInstaller) grantAppPermissions(ctx context.Context, tx pgx.Tx, tenantID, adminRoleID string, app catalog.CatalogApp) error {
	permissions, err := appPermissions(app)
	if err != nil {
		return err
	}

	for _, perm := range permissions {
		// A root-only permission is the tenant's root's and nobody else's: not
		// the admin role's, not a default role's. A tenant with no root (one an
		// operator opened, a sandbox) leaves it with nobody — which is the point.
		if perm.RootOnly {
			if _, err := tx.Exec(ctx,
				`DELETE FROM workspace.role_permissions rp
				  USING workspace.roles r, registry.permissions p
				  WHERE rp.role_id = r.id AND rp.permission_id = p.id
				    AND r.tenant_id = $1 AND r.code <> $2 AND p.code = $3`,
				tenantID, nexus.RoleRoot, perm.Code); err != nil {
				return fmt.Errorf("take %s from the roles that are not root: %w", perm.Code, err)
			}
			if _, err := tx.Exec(ctx, `INSERT INTO workspace.role_permissions(role_id,permission_id)
				SELECT r.id,p.id FROM workspace.roles r JOIN registry.permissions p ON p.code=$3
				WHERE r.tenant_id=$1 AND r.code=$2 ON CONFLICT DO NOTHING`,
				tenantID, nexus.RoleRoot, perm.Code); err != nil {
				return fmt.Errorf("grant %s to the root role: %w", perm.Code, err)
			}
			continue
		}

		// Grant to tenant admin role
		if adminRoleID != "" {
			if _, err := tx.Exec(ctx,
				`INSERT INTO workspace.role_permissions (role_id, permission_id)
				 SELECT $1, p.id FROM registry.permissions p WHERE p.code = $2
				 ON CONFLICT DO NOTHING`, adminRoleID, perm.Code); err != nil {
				return fmt.Errorf("grant %s to the admin role: %w", perm.Code, err)
			}
		}

		// A permission the module marks administrative stops here. The admin
		// role has it from the grant above; the default manager and user roles
		// do not get it, and an administrator who wants somebody to have it
		// says so in Access control.
		if perm.AdminOnly {
			continue
		}

		for _, roleCode := range defaultRolesFor(perm) {
			if _, err := tx.Exec(ctx, `INSERT INTO workspace.role_permissions(role_id,permission_id)
				SELECT r.id,p.id FROM workspace.roles r JOIN registry.permissions p ON p.code=$3
				WHERE r.tenant_id=$1 AND r.code=$2 AND r.active ON CONFLICT DO NOTHING`,
				tenantID, roleCode, perm.Code); err != nil {
				return fmt.Errorf("grant %s to the %s role: %w", perm.Code, roleCode, err)
			}
		}
	}
	return nil
}

// defaultRolesFor is who gets this permission when the app is installed.
//
// The app's own answer, when it gave one. When it did not, the suffix rule the
// platform has always used stands in: `.read` to everybody, `.manage` to
// managers.
//
// Deprecated: the suffix fallback. A naming convention should not be a
// contract — it cannot express "apply for a service", it cannot be checked, and
// it silently decides who may do something for every module that has not heard
// of it. A permission with no DefaultRoles will reach no default role in v2;
// see docs/MODULES.md. Until then a module that says nothing keeps exactly
// the grants it had.
func defaultRolesFor(perm nexus.PermissionDefinition) []string {
	if len(perm.DefaultRoles) > 0 {
		return perm.DefaultRoles
	}
	switch {
	case strings.HasSuffix(perm.Code, ".read"):
		return []string{nexus.DefaultRoleManager, nexus.DefaultRoleUser}
	case strings.HasSuffix(perm.Code, ".manage"):
		return []string{nexus.DefaultRoleManager}
	default:
		return nil
	}
}

// recordInstallationEvent appends one line to an installation's history.
func recordInstallationEvent(ctx context.Context, tx pgx.Tx, installID, eventType string, details map[string]string, at time.Time) error {
	encoded, err := json.Marshal(details)
	if err != nil {
		return fmt.Errorf("encode %s event details: %w", eventType, err)
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO workspace.installation_events (id, installation_id, event_type, details, created_at)
		 VALUES ($1, $2, $3, $4, $5)`,
		uuid.New().String(), installID, eventType, encoded, at); err != nil {
		return fmt.Errorf("record %s event: %w", eventType, err)
	}
	return nil
}
