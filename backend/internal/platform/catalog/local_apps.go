/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"log/slog"
	"sync"

	manifest "github.com/gerege-systems/nexus/backend/pkg/catalog"
)

// A deployment's own apps beside the App Store's (docs/APPS.md).
//
// A platform may have local apps: ones it carries itself and serves only its
// own organisations and people, until — if ever — it sends them to the App
// Store. They come from the bundled catalogue file and from code
// (RegisterLocal). A registry, when one is configured, used to replace them
// outright; now its catalogue is joined to them, and where both name the same
// id the registry's wins: that is the app once it has been published.

var (
	registeredMu sync.Mutex
	registered   []manifest.CatalogApp
)

// RegisterLocal adds an app this deployment carries in code to every catalogue
// it serves. Call it before the catalogue is loaded.
func RegisterLocal(app manifest.CatalogApp) {
	registeredMu.Lock()
	defer registeredMu.Unlock()
	registered = append(registered, app)
}

// withLocal joins the deployment's own apps to apps.
func (p *Provider) withLocal(apps []manifest.CatalogApp) []manifest.CatalogApp {
	p.bundledOnce.Do(func() {
		if p.cfg.FilePath == "" {
			return
		}
		bundled, err := LoadFile(p.cfg.FilePath, p.cfg.PlatformVersion)
		if err != nil {
			slog.Warn("catalog: the bundled file could not be read for its local apps", "path", p.cfg.FilePath, "error", err)
			return
		}
		p.bundled = bundled
	})
	registeredMu.Lock()
	local := append(append([]manifest.CatalogApp(nil), p.bundled...), registered...)
	registeredMu.Unlock()

	seen := make(map[string]bool, len(apps))
	for _, app := range apps {
		seen[app.ID] = true
	}
	out := append([]manifest.CatalogApp(nil), apps...)
	for _, app := range local {
		if !seen[app.ID] {
			seen[app.ID] = true
			out = append(out, app)
		}
	}
	return out
}
