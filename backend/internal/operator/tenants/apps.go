/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/config"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// The apps an organisation is allowed.
//
// Every app, which is what an organisation has until somebody says otherwise,
// or a list the console chose — when the organisation is opened, or later from
// its page. The list lives in registry.tenant_app_access (migration 00165) and
// the tenant plane enforces it everywhere an app is offered, installed, opened
// or drawn in a menu (internal/workspace/appinstall/allowed.go). Taking an app
// off the list closes it and keeps its installation and its data; putting it
// back opens it as it was.

// CatalogApp is one app an organisation could have on this deployment: the
// organisation store's own list, so the console offers to allow exactly what
// an organisation could install.
type CatalogApp struct {
	ID   string `json:"id"`
	Slug string `json:"slug"`
	Name string `json:"name"`
	// Default is one of the distribution's default apps, which every
	// organisation receives without asking — when it is allowed.
	Default bool `json:"default"`
}

// AccessApp is a CatalogApp as it stands for one organisation.
type AccessApp struct {
	CatalogApp
	Allowed   bool `json:"allowed"`
	Installed bool `json:"installed"`
	Enabled   bool `json:"enabled"`
}

// AppAccess is one organisation's allowed apps.
type AppAccess struct {
	TenantID string `json:"tenant_id"`
	// All is every app, including ones the catalogue gains later. False means
	// Allowed is the whole list.
	All     bool     `json:"all"`
	Allowed []string `json:"allowed"`
	// Apps is the catalogue as it stands for this organisation, for the screen
	// to draw. An app installed here that the catalogue no longer carries is
	// not in it; allowing it is not a decision anybody can act on.
	Apps      []AccessApp `json:"apps"`
	UpdatedAt *time.Time  `json:"updated_at,omitempty"`
}

// ErrUnknownApp is an allowed-apps list naming an app an organisation cannot
// have here.
var ErrUnknownApp = errors.New("the list names an app this deployment does not offer organisations")

// catalogApps is the deployment's organisation apps, or none when the platform
// was built without them (tests that need no catalogue).
func (s *Service) catalogApps(locale string) []CatalogApp {
	if s.organisationApps == nil {
		return nil
	}
	return s.organisationApps(locale)
}

// normaliseAllowed resolves a list from the console — ids or slugs — to the
// catalogue's ids, refusing what an organisation could not have.
func normaliseAllowed(apps []CatalogApp, wanted []string) ([]string, error) {
	out := make([]string, 0, len(wanted))
	for _, raw := range wanted {
		name := strings.TrimSpace(raw)
		if name == "" {
			continue
		}
		at := slices.IndexFunc(apps, func(app CatalogApp) bool { return app.ID == name || app.Slug == name })
		if at < 0 {
			return nil, fmt.Errorf("%w: %s", ErrUnknownApp, name)
		}
		if !slices.Contains(out, apps[at].ID) {
			out = append(out, apps[at].ID)
		}
	}
	slices.Sort(out)
	return out, nil
}

// GetAppAccess reads which apps an organisation is allowed.
func (s *Service) GetAppAccess(ctx context.Context, tenantID, locale string) (AppAccess, error) {
	ctx = operator.Scoped(ctx)
	access := AppAccess{TenantID: tenantID, All: true, Allowed: []string{}}

	var exists bool
	if err := s.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM registry.tenants WHERE id = $1::uuid)`, tenantID).
		Scan(&exists); err != nil {
		if operator.IsInvalidUUID(err) {
			return AppAccess{}, operator.ErrTenantNotFound
		}
		return AppAccess{}, fmt.Errorf("control plane: find the organisation: %w", err)
	}
	if !exists {
		return AppAccess{}, operator.ErrTenantNotFound
	}

	var allowed []string
	var updatedAt time.Time
	err := s.db.QueryRow(ctx,
		`SELECT app_ids, updated_at FROM registry.tenant_app_access WHERE tenant_id = $1::uuid`, tenantID).
		Scan(&allowed, &updatedAt)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
	case err != nil:
		return AppAccess{}, fmt.Errorf("control plane: read the allowed apps: %w", err)
	default:
		access.All = false
		if allowed != nil {
			access.Allowed = allowed
		}
		access.UpdatedAt = &updatedAt
	}

	rows, err := s.db.Query(ctx,
		`SELECT app_id, enabled FROM workspace.app_installations WHERE tenant_id = $1::uuid`, tenantID)
	if err != nil {
		return AppAccess{}, fmt.Errorf("control plane: read the installed apps: %w", err)
	}
	installed := map[string]bool{}
	for rows.Next() {
		var id string
		var enabled bool
		if err := rows.Scan(&id, &enabled); err != nil {
			rows.Close()
			return AppAccess{}, fmt.Errorf("control plane: read the installed apps: %w", err)
		}
		installed[id] = enabled
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return AppAccess{}, fmt.Errorf("control plane: read the installed apps: %w", err)
	}

	for _, app := range s.catalogApps(locale) {
		enabled, has := installed[app.ID]
		access.Apps = append(access.Apps, AccessApp{
			CatalogApp: app,
			Allowed:    access.All || slices.Contains(access.Allowed, app.ID),
			Installed:  has, Enabled: has && enabled,
		})
	}
	if access.Apps == nil {
		access.Apps = []AccessApp{}
	}
	return access, nil
}

// SetAppAccess decides which apps an organisation is allowed: every app (all),
// or exactly the ones named.
func (s *Service) SetAppAccess(ctx context.Context, sess operator.Session, tenantID string, all bool, wanted []string, reason string) error {
	before, err := s.GetAppAccess(ctx, tenantID, config.SupportedLocales[0])
	if err != nil {
		return err
	}
	var allowed []string
	if !all {
		if allowed, err = normaliseAllowed(s.catalogApps(config.SupportedLocales[0]), wanted); err != nil {
			return err
		}
	}

	err = s.op.Do(ctx, sess, operator.Change{
		Action:     "tenant.apps.allow",
		TargetType: "tenant",
		TargetID:   tenantID,
		Reason:     reason,
		Before:     map[string]any{"all": before.All, "allowed": before.Allowed},
		After:      map[string]any{"all": all, "allowed": allowed},
	}, func(ctx context.Context, tx pgx.Tx) error {
		return writeAppAccess(ctx, tx, tenantID, all, allowed, sess.Email)
	})
	if err != nil {
		return err
	}
	// The gate caches what each organisation may open, on every replica.
	s.changed(tenantID)
	return nil
}

// writeAppAccess is the row itself: none for every app, the list otherwise.
func writeAppAccess(ctx context.Context, tx pgx.Tx, tenantID string, all bool, allowed []string, by string) error {
	if all {
		_, err := tx.Exec(ctx, `DELETE FROM registry.tenant_app_access WHERE tenant_id = $1::uuid`, tenantID)
		return err
	}
	if allowed == nil {
		allowed = []string{}
	}
	_, err := tx.Exec(ctx,
		`INSERT INTO registry.tenant_app_access (tenant_id, app_ids, updated_at, updated_by)
		 VALUES ($1::uuid, $2, NOW(), $3)
		 ON CONFLICT (tenant_id) DO UPDATE
		    SET app_ids = EXCLUDED.app_ids, updated_at = NOW(), updated_by = EXCLUDED.updated_by`,
		tenantID, allowed, by)
	return err
}

func (s *Service) handleListCatalogApps(w http.ResponseWriter, r *http.Request) {
	apps := s.catalogApps(config.LocaleFromRequest(r))
	if apps == nil {
		apps = []CatalogApp{}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"apps": apps})
}

func (s *Service) handleGetAppAccess(w http.ResponseWriter, r *http.Request) {
	access, err := s.GetAppAccess(r.Context(), chi.URLParam(r, "id"), config.LocaleFromRequest(r))
	if err != nil {
		operator.Fail(w, err, "could not read the allowed apps", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, access)
}

func (s *Service) handleSetAppAccess(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		All     bool     `json:"all"`
		Allowed []string `json:"allowed"`
		Reason  string   `json:"reason"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if err := s.SetAppAccess(r.Context(), sess, chi.URLParam(r, "id"), body.All, body.Allowed, body.Reason); err != nil {
		operator.Fail(w, err, "could not save the allowed apps", refusals...)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

// allowedForAudit is the allowed-apps decision as the trail records it: "all",
// or the list.
func allowedForAudit(listed bool, allowed []string) any {
	if !listed {
		return "all"
	}
	if allowed == nil {
		return []string{}
	}
	return allowed
}
