package appinstall

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/gerege-systems/nexus/backend/pkg/catalog"

	"github.com/gerege-systems/nexus/backend/internal/workspace/audit"
	"github.com/jackc/pgx/v5"
)

// UpgradeApp moves one tenant's installation to the version the catalogue now
// carries, and reports which version it came from.
//
// The work is InstallApp's: dependencies are resolved again (a new version may
// have gained one), every version in the resolved order moves, and each app
// whose version actually changed records an 'upgraded' event. What is added
// here is the two refusals — an app this tenant never installed, and an
// installation that is already on the catalogue version — because "upgrade"
// has to be able to say no rather than quietly reinstall.
func (ai *AppInstaller) UpgradeApp(ctx context.Context, tenantID, appSlug, userID string) (from string, to string, err error) {
	targetApp, ok := ai.GetAppBySlug(appSlug)
	if !ok {
		return "", "", fmt.Errorf("%w: %s", ErrAppNotFound, appSlug)
	}

	var installed, pinned string
	err = ai.db.QueryRow(ctx,
		`SELECT installed_version, COALESCE(pinned_version, '')
		   FROM workspace.app_installations WHERE tenant_id = $1 AND app_id = $2`,
		tenantID, targetApp.ID).Scan(&installed, &pinned)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", "", fmt.Errorf("%w: %s", ErrNotInstalled, appSlug)
	}
	if err != nil {
		return "", "", fmt.Errorf("read installation of %s: %w", targetApp.ID, err)
	}

	if !catalog.IsNewerVersion(targetApp.Version, installed) {
		return installed, targetApp.Version, ErrAlreadyCurrent
	}

	if err := ai.installOrUpgrade(ctx, tenantID, appSlug, userID); err != nil {
		return installed, targetApp.Version, err
	}

	// A pinned installation that is upgraded on purpose stays pinned — to the
	// version the administrator has just approved. Clearing the pin instead
	// would turn one deliberate upgrade into consent for every future one,
	// which is the opposite of what pinning was asked for.
	if pinned != "" {
		if _, err := ai.db.Exec(ctx,
			`UPDATE workspace.app_installations SET pinned_version = $1, updated_at = $2
			   WHERE tenant_id = $3 AND app_id = $4`,
			targetApp.Version, time.Now(), tenantID, targetApp.ID); err != nil {
			return installed, targetApp.Version, fmt.Errorf("move the version pin of %s: %w", targetApp.ID, err)
		}
	}

	audit.Record(ctx, tenantID, userID, "app.upgrade", targetApp.ID, map[string]any{
		"app_slug": targetApp.Slug,
		"from":     installed,
		"to":       targetApp.Version,
	})

	return installed, targetApp.Version, nil
}

// SetEnabled switches an installed app on or off for a tenant, keeping its
// row: a disabled app is a gate, not a deletion.
func (ai *AppInstaller) SetEnabled(ctx context.Context, tenantID, appSlug, userID string, enabled bool) error {
	targetApp, ok := ai.GetAppBySlug(appSlug)
	if !ok {
		return fmt.Errorf("%w: %s", ErrAppNotFound, appSlug)
	}

	status, action := "disabled", "app.disable"
	if !enabled && IsCore(targetApp.ID) {
		return fmt.Errorf("%w: %s", ErrCoreApp, targetApp.Slug)
	}
	if enabled {
		status, action = "installed", "app.enable"
		// Switching off is always allowed; switching on an app the console has
		// not allowed would be a way round the list.
		if err := ai.requireAllowed(ctx, tenantID, targetApp.ID); err != nil {
			return err
		}
		if err := ai.requireLocal(ctx, targetApp.ID, ErrAppNotFound); err != nil {
			return err
		}
	}
	res, err := ai.db.Exec(ctx,
		`UPDATE workspace.app_installations SET enabled = $4, status = $5, updated_at = $1
		 WHERE tenant_id = $2 AND app_id = $3`,
		time.Now(), tenantID, targetApp.ID, enabled, status)
	if err != nil {
		return fmt.Errorf("update the installation of %s: %w", targetApp.Slug, err)
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("%w: %s", ErrNotInstalled, targetApp.Slug)
	}

	audit.Record(ctx, tenantID, userID, action, targetApp.ID, map[string]any{
		"app_slug": targetApp.Slug,
	})

	ai.syncPackages(ctx)
	return nil
}
