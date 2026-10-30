/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package apps

import (
	"context"
	"errors"
	"sort"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	appcatalog "github.com/gerege-systems/nexus/backend/internal/platform/catalog"
	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/pkg/catalog"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/jackc/pgx/v5"
)

// Listed is one row of the store: a built-in, a core app, or a catalogue app
// on the operator surface, with what this deployment can and has done with it.
type Listed struct {
	ID          string `json:"id"`
	Slug        string `json:"slug"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Version     string `json:"version"`
	// Builtin is true for the console's base apps that are always installed
	// and never changed.
	Builtin bool `json:"builtin"`
	// Source says where the row comes from: "core" (the console's own apps,
	// builtin.go, or a distribution's replacement) or "catalog".
	Source string `json:"source"`
	// Icon is a lucide name: the tile's icon for a core app, or the first
	// console-menu group's icon (else "package") for a catalogue app.
	Icon string `json:"icon"`
	// Category is the catalogue's own, empty for a core app.
	Category string `json:"category"`
	// Runnable says the binary carries a nexus.ConsoleApp with this id; a
	// catalogue entry without one is offered by the catalogue but cannot be
	// installed here.
	Runnable         bool   `json:"runnable"`
	Installed        bool   `json:"installed"`
	Enabled          bool   `json:"enabled"`
	InstalledVersion string `json:"installed_version,omitempty"`
}

type row struct {
	version string
	enabled bool
}

func (s *Service) rows(ctx context.Context) (map[string]row, error) {
	rs, err := s.db.Query(operator.Scoped(ctx),
		`SELECT app_id, installed_version, enabled FROM operator.console_apps`)
	if err != nil {
		return nil, err
	}
	defer rs.Close()
	out := map[string]row{}
	for rs.Next() {
		var id string
		var r row
		if err := rs.Scan(&id, &r.version, &r.enabled); err != nil {
			return nil, err
		}
		out[id] = r
	}
	return out, rs.Err()
}

// consoleApp is the compiled-in module behind an id, if it has console screens.
func consoleApp(id string) (nexus.ConsoleApp, bool) {
	m, ok := nexus.Get(id)
	if !ok {
		return nil, false
	}
	app, ok := m.(nexus.ConsoleApp)
	return app, ok
}

func (s *Service) offered(ctx context.Context) ([]catalog.CatalogApp, error) {
	all, err := s.catalog(ctx)
	if err != nil {
		return nil, err
	}
	out := all[:0:0]
	for _, app := range all {
		if app.Manifest.HasSurface(catalog.SurfaceConsole) {
			out = append(out, app)
		}
	}
	return out, nil
}

// List is the store's table: the console's own apps, then the catalogue.
func (s *Service) List(ctx context.Context) ([]Listed, error) {
	offered, err := s.offered(ctx)
	if err != nil {
		return nil, err
	}
	installed, err := s.rows(ctx)
	if err != nil {
		return nil, err
	}
	// The catalogue is the global one; this store offers what this binary
	// carries and what an operator added to the local store (POST
	// /catalog/local). The rail (Menus) reads every installed app whether or
	// not it is still offered: leaving the store uninstalls nothing.
	local, err := appcatalog.LocalApps(operator.Scoped(ctx), s.db)
	if err != nil {
		return nil, err
	}
	bases := nexus.ConsoleBases()
	out := make([]Listed, 0, len(bases)+len(offered))
	for _, a := range bases {
		t := a.ConsoleTile()
		l := Listed{
			ID: t.ID, Slug: strings.TrimPrefix(t.ID, BuiltinPrefix), Name: t.Label, Version: config.PlatformVersion,
			Source: "core", Icon: t.Icon, Runnable: true, Installed: true, Enabled: true,
			InstalledVersion: config.PlatformVersion,
		}
		if a.Optional() {
			r, has := installed[t.ID]
			// A core app's code ships in this binary, so an installed one runs
			// the version running now — whatever version was recorded when it
			// was installed. Reporting that record offered an "upgrade" to the
			// version already running after every release.
			l.Installed, l.Enabled = has, has && r.enabled
			if !has {
				l.InstalledVersion = ""
			}
		} else {
			l.Builtin = true
		}
		out = append(out, l)
	}
	for _, app := range offered {
		m, runnable := consoleApp(app.ID)
		if _, listed := local[app.ID]; !runnable && !listed {
			continue
		}
		r, has := installed[app.ID]
		icon := "package"
		if runnable {
			icon = firstGroupIcon(m)
		}
		out = append(out, Listed{
			ID: app.ID, Slug: app.Slug, Name: app.Name, Description: app.Description, Version: app.Version,
			Source: "catalog", Icon: icon, Category: app.Category,
			Runnable: runnable, Installed: has, Enabled: has && r.enabled, InstalledVersion: r.version,
		})
	}
	return out, nil
}

// entry finds a catalogue app on the operator surface by id.
func (s *Service) entry(ctx context.Context, id string) (catalog.CatalogApp, error) {
	if IsBuiltin(id) {
		return catalog.CatalogApp{}, ErrBuiltin
	}
	offered, err := s.offered(ctx)
	if err != nil {
		return catalog.CatalogApp{}, err
	}
	for _, app := range offered {
		if app.ID == id {
			return app, nil
		}
	}
	return catalog.CatalogApp{}, ErrNotInCatalog
}

// change is every write of this screen: reasoned, audited, and the gate's
// memory of the app forgotten.
func (s *Service) change(ctx context.Context, sess operator.Session, action, id, reason string, after any,
	fn func(context.Context, pgx.Tx) error) error {
	err := s.op.Do(ctx, sess, operator.Change{
		Action: action, TargetType: "console_app", TargetID: id, Reason: reason, After: after,
	}, fn)
	s.gate.Forget(id)
	return err
}

// installVersion answers what an id would be installed/upgraded at: the
// platform's own version for a core app (no catalogue entry, always
// runnable), else the catalogue's version — and refuses what neither the
// console nor the catalogue offers.
func (s *Service) installVersion(ctx context.Context, id string) (string, error) {
	if IsCore(id) {
		return config.PlatformVersion, nil
	}
	app, err := s.entry(ctx, id)
	if err != nil {
		return "", err
	}
	if _, runnable := consoleApp(id); !runnable {
		return "", ErrNotRunnable
	}
	return app.Version, nil
}

// Install puts a core or catalogue app into the rail.
func (s *Service) Install(ctx context.Context, sess operator.Session, id, reason string) error {
	if IsBuiltin(id) {
		return ErrBuiltin
	}
	version, err := s.installVersion(ctx, id)
	if err != nil {
		return err
	}
	return s.change(ctx, sess, "operator.app.install", id, reason, map[string]any{"version": version},
		func(ctx context.Context, tx pgx.Tx) error {
			_, err := tx.Exec(ctx,
				`INSERT INTO operator.console_apps (app_id, installed_version)
				 VALUES ($1, $2)
				 ON CONFLICT (app_id) DO UPDATE SET installed_version = EXCLUDED.installed_version,
				     enabled = TRUE, updated_at = NOW()`, id, version)
			return err
		})
}

// Upgrade moves an installed app to the catalogue's (or the platform's own)
// version.
func (s *Service) Upgrade(ctx context.Context, sess operator.Session, id, reason string) error {
	if IsBuiltin(id) {
		return ErrBuiltin
	}
	version, err := s.installVersion(ctx, id)
	if err != nil {
		return err
	}
	return s.change(ctx, sess, "operator.app.upgrade", id, reason, map[string]any{"version": version},
		func(ctx context.Context, tx pgx.Tx) error {
			tag, err := tx.Exec(ctx,
				`UPDATE operator.console_apps SET installed_version = $2, updated_at = NOW() WHERE app_id = $1`,
				id, version)
			if err == nil && tag.RowsAffected() == 0 {
				return ErrNotInstalled
			}
			return err
		})
}

// SetEnabled switches an installed app on or off without forgetting it.
func (s *Service) SetEnabled(ctx context.Context, sess operator.Session, id string, enabled bool, reason string) error {
	if IsBuiltin(id) {
		return ErrBuiltin
	}
	action := "operator.app.disable"
	if enabled {
		action = "operator.app.enable"
	}
	return s.change(ctx, sess, action, id, reason, map[string]any{"enabled": enabled},
		func(ctx context.Context, tx pgx.Tx) error {
			tag, err := tx.Exec(ctx,
				`UPDATE operator.console_apps SET enabled = $2, updated_at = NOW() WHERE app_id = $1`, id, enabled)
			if err == nil && tag.RowsAffected() == 0 {
				return ErrNotInstalled
			}
			return err
		})
}

// Uninstall takes an app out of the rail. Its module stays compiled in; only
// the platform's decision to show it is withdrawn.
func (s *Service) Uninstall(ctx context.Context, sess operator.Session, id, reason string) error {
	if IsBuiltin(id) {
		return ErrBuiltin
	}
	return s.change(ctx, sess, "operator.app.uninstall", id, reason, nil,
		func(ctx context.Context, tx pgx.Tx) error {
			tag, err := tx.Exec(ctx, `DELETE FROM operator.console_apps WHERE app_id = $1`, id)
			if err == nil && tag.RowsAffected() == 0 {
				return ErrNotInstalled
			}
			return err
		})
}

// enabled answers the gate: is this app installed and switched on. Built-ins
// always are. Cached briefly; every change through this screen forgets it.
func (s *Service) enabled(ctx context.Context, id string) (bool, error) {
	if IsBuiltin(id) {
		return true, nil
	}
	if on, cached := s.gate.Get(id); cached {
		return on, nil
	}
	var on bool
	err := s.db.QueryRow(operator.Scoped(ctx),
		`SELECT enabled FROM operator.console_apps WHERE app_id = $1`, id).Scan(&on)
	if errors.Is(err, pgx.ErrNoRows) {
		on, err = false, nil
	}
	if err != nil {
		return false, err
	}
	s.gate.Put(id, on)
	return on, nil
}

// firstGroupIcon is the icon of a console app's first menu group — the same
// one that ends up as its tile's icon — or "package" if it has none.
func firstGroupIcon(m nexus.ConsoleApp) string {
	for _, def := range m.ConsoleMenus() {
		if def.Path == "" && def.ExternalURL == "" {
			if def.Icon != "" {
				return def.Icon
			}
			break
		}
	}
	return "package"
}

// tileOf shapes a module's console menus into a tile. Groups are the
// definitions without a path; items hang off them by ParentID. An item with
// no group goes into a group named after the app.
func tileOf(app catalog.CatalogApp, m nexus.ConsoleApp, locale string) Tile {
	name := app.Name
	if tr, ok := app.Translations[locale]; ok && tr.Name != "" {
		name = tr.Name
	}
	tile := Tile{ID: app.ID, Label: name, Literal: true, Icon: firstGroupIcon(m), Order: 100 + app.Manifest.Order}
	index := map[string]int{}
	for _, def := range m.ConsoleMenus() {
		if def.Path == "" && def.ExternalURL == "" {
			index[def.ID] = len(tile.Sections)
			tile.Sections = append(tile.Sections, Section{ID: app.ID + "." + def.ID, Label: def.Label})
		}
	}
	for _, def := range m.ConsoleMenus() {
		if def.Path == "" {
			continue
		}
		at, ok := index[def.ParentID]
		if !ok {
			// Every orphan item — whatever unknown ParentID it names — shares
			// one fallback section, so Section.ID (a React list key) stays
			// unique per tile.
			at, ok = index[""]
			if !ok {
				tile.Sections = append(tile.Sections, Section{ID: app.ID, Label: name})
				at = len(tile.Sections) - 1
				index[""] = at
			}
		}
		tile.Sections[at].Items = append(tile.Sections[at].Items, Item{Href: def.Path, Label: def.Label, Icon: def.Icon})
	}
	// A group declared with no items under it is not a destination; drop it
	// before it reaches the frontend, which would otherwise render an empty
	// fold with nothing inside.
	kept := tile.Sections[:0]
	for _, sec := range tile.Sections {
		if len(sec.Items) > 0 {
			kept = append(kept, sec)
		}
	}
	tile.Sections = kept
	return tile
}

// Menus are the tiles this operator's rail shows: the console's own apps (the
// optional ones only once installed and enabled), then every installed and
// enabled catalogue app, each only if the role holds its capability.
func (s *Service) Menus(ctx context.Context, sess operator.Session, locale string) ([]Tile, error) {
	offered, err := s.offered(ctx)
	if err != nil {
		return nil, err
	}
	installed, err := s.rows(ctx)
	if err != nil {
		return nil, err
	}
	var tiles []Tile
	for _, a := range nexus.ConsoleBases() {
		t := a.ConsoleTile()
		if r, has := installed[t.ID]; a.Optional() && (!has || !r.enabled) {
			continue
		}
		if capability := a.ConsoleCapability(); capability != "" && !sess.Role.Can(operator.Capability(capability)) {
			continue
		}
		tiles = append(tiles, t)
	}
	for _, app := range offered {
		r, has := installed[app.ID]
		if !has || !r.enabled {
			continue
		}
		m, runnable := consoleApp(app.ID)
		if !runnable {
			continue
		}
		if capability := m.ConsoleCapability(); capability != "" && !sess.Role.Can(operator.Capability(capability)) {
			continue
		}
		tile := tileOf(app, m, locale)
		if len(tile.Sections) == 0 || len(tile.Sections[0].Items) == 0 {
			continue // an app with nowhere to go is not a tile
		}
		tiles = append(tiles, tile)
	}
	sort.SliceStable(tiles, func(i, j int) bool { return tiles[i].Order < tiles[j].Order })
	return tiles, nil
}
