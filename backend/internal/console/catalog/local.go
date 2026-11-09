/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	appcatalog "github.com/gerege-systems/nexus/backend/internal/platform/catalog"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// The local App Store, as the console fills it (internal/platform/catalog/local.go).
//
// The global list is the catalogue the sync fetches and verifies, searched here
// rather than at the registry, which serves nothing but the signed document.
// An operator adds an app from it to the local list, or takes one out; the
// installations and the data stay where they are either way.

// StoreApp is one app of the global catalogue, and where it stands here.
type StoreApp struct {
	ID          string `json:"id"`
	Slug        string `json:"slug"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Icon        string `json:"icon"`
	Version     string `json:"version"`
	Kind        string `json:"kind"`
	// Local is in this deployment's store: listed, or compiled into the binary.
	Local bool `json:"local"`
	// Removable is listed by an operator, so an operator can take it out. A
	// compiled app ships with the deployment and is local without a row.
	Removable bool `json:"removable"`
	// Installed is by any organisation or by the console.
	Installed bool `json:"installed"`
	// Restricted is open only to the organisations and people listed (audience.go).
	Restricted bool `json:"restricted"`
	// Core is every organisation's and every person's, installed without asking (audience.go).
	Core bool `json:"core"`
}

// storeApps is the global catalogue with each app's standing, followed by any
// listed app the catalogue no longer carries — still the operator's to remove.
func (s *Service) storeApps(ctx context.Context, locale string) ([]StoreApp, error) {
	global, err := s.catalogFn(ctx)
	if err != nil {
		return nil, err
	}
	ctx = operator.Scoped(ctx)
	local, err := appcatalog.LocalApps(ctx, s.db)
	if err != nil {
		return nil, err
	}
	rows, err := s.db.Query(ctx, `SELECT app_id FROM workspace.app_installations
		UNION SELECT app_id FROM operator.console_apps`)
	if err != nil {
		return nil, err
	}
	installedIDs, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, err
	}
	restricted, err := appSet(ctx, s.db, "app_audience")
	if err != nil {
		return nil, err
	}
	core, err := appSet(ctx, s.db, "core_apps")
	if err != nil {
		return nil, err
	}
	installed := make(map[string]bool, len(installedIDs))
	for _, id := range installedIDs {
		installed[id] = true
	}

	out := make([]StoreApp, 0, len(global))
	seen := make(map[string]bool, len(global))
	for _, app := range global {
		seen[app.ID] = true
		text := app.Localized(locale)
		_, listed := local[app.ID]
		_, compiled := nexus.Get(app.ID)
		out = append(out, StoreApp{
			ID: app.ID, Slug: app.Slug, Name: text.Name, Description: text.Description,
			Icon: app.IconURL, Version: app.Version, Kind: appcatalog.Kind(app.Manifest),
			Local: listed || compiled, Removable: listed, Installed: installed[app.ID], Restricted: restricted[app.ID],
			Core: core[app.ID],
		})
	}
	for id, kind := range local {
		if !seen[id] {
			out = append(out, StoreApp{ID: id, Name: id, Kind: kind, Local: true, Removable: true, Installed: installed[id],
				Restricted: restricted[id], Core: core[id]})
		}
	}
	return out, nil
}

// handleGlobalApps answers GET /catalog/global?q=&kind=console|organisation.
func (s *Service) handleGlobalApps(w http.ResponseWriter, r *http.Request) {
	s.listStoreApps(w, r, false)
}

// handleLocalApps answers GET /catalog/local?kind=: the local store, both kinds.
func (s *Service) handleLocalApps(w http.ResponseWriter, r *http.Request) {
	s.listStoreApps(w, r, true)
}

func (s *Service) listStoreApps(w http.ResponseWriter, r *http.Request, localOnly bool) {
	kind := r.URL.Query().Get("kind")
	if kind != "" && kind != appcatalog.KindConsole && kind != appcatalog.KindOrganisation {
		httpx.Error(w, http.StatusBadRequest, "kind must be console or organisation")
		return
	}
	q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
	apps, err := s.storeApps(r.Context(), config.LocaleFromRequest(r))
	if err != nil {
		operator.Fail(w, err, "could not read the App Store")
		return
	}
	out := apps[:0]
	for _, app := range apps {
		if (localOnly && !app.Local) || (kind != "" && app.Kind != kind) {
			continue
		}
		if q != "" && !strings.Contains(strings.ToLower(app.ID+" "+app.Slug+" "+app.Name+" "+app.Description), q) {
			continue
		}
		out = append(out, app)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"apps": out})
}

// handleAddLocalApp answers POST /catalog/local {app_id, reason}: the app goes
// into this deployment's store, with the kind its manifest gives it.
func (s *Service) handleAddLocalApp(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	var body struct {
		AppID  string `json:"app_id"`
		Reason string `json:"reason"`
	}
	if !operator.Decode(w, r, &body) {
		return
	}
	if len(body.Reason) > 500 {
		httpx.Error(w, http.StatusBadRequest, "reason must be 500 characters or less")
		return
	}
	global, err := s.catalogFn(r.Context())
	if err != nil {
		operator.Fail(w, err, "could not read the catalogue")
		return
	}
	kind := ""
	for _, app := range global {
		if app.ID == body.AppID {
			kind = appcatalog.Kind(app.Manifest)
		}
	}
	if kind == "" {
		httpx.Error(w, http.StatusNotFound, "that app is not in the global catalogue")
		return
	}
	err = s.op.Do(r.Context(), sess, operator.Change{
		Action: "catalog.local_add", TargetType: "app", TargetID: body.AppID, Reason: body.Reason,
		After: map[string]any{"kind": kind},
	}, func(ctx context.Context, tx pgx.Tx) error {
		_, err := tx.Exec(ctx, `INSERT INTO registry.local_apps (app_id, kind, added_by)
			VALUES ($1, $2, $3::uuid) ON CONFLICT (app_id) DO NOTHING`, body.AppID, kind, sess.ID)
		// registry.apps is written by the sync; an app it could not save has
		// no row to point at, and could not be installed either.
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			return operator.Conflict("the catalogue has not saved this app yet; sync the catalogue and try again")
		}
		return err
	})
	if err != nil {
		operator.Fail(w, err, "could not add the app")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "added", "kind": kind})
}

// removeLocalApp takes an app out of the store. Nothing installed is touched.
func (s *Service) removeLocalApp(ctx context.Context, sess operator.Session, id, reason string) error {
	return s.op.Do(ctx, sess, operator.Change{
		Action: "catalog.local_remove", TargetType: "app", TargetID: id, Reason: reason,
	}, func(ctx context.Context, tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `DELETE FROM registry.local_apps WHERE app_id = $1`, id)
		if err == nil && tag.RowsAffected() == 0 {
			return operator.NotFound("that app is not on the local list")
		}
		return err
	})
}
