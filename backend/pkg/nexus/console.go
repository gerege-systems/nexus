/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package nexus

import (
	"net/http"
	"sort"
	"sync"

	"github.com/go-chi/chi/v5"
)

// The apps the operator console is made of.
//
// The console ships with a few apps of its own — Platform and Settings, which
// are always on the rail, and Ops, which an operator installs from the
// console's App Store. They are registered here rather than written into the
// operator plane so that a distribution can change any of them without
// editing the core: register a ConsoleBaseApp under the same tile id from
// host.Options.Modules and it replaces the core's. Last writer wins, the same
// as Register; the core registers at init, before any distribution code runs.
//
//	host.Run(host.Options{Modules: func(nexus.Platform) {
//	    ops, _ := nexus.ConsoleBase("nexus.console.ops")
//	    tile := ops.ConsoleTile()
//	    tile.Sections = append(tile.Sections, nexus.ConsoleSection{...})
//	    nexus.RegisterConsoleBase(nexus.StaticConsoleApp{Tile: tile, Installable: true})
//	}})
//
// These are separate from the module registry on purpose: a base app is a
// tile, not a tenant module, and nothing that walks nexus.List() — tenant
// menus, module migrations, the catalogue check — should ever see one.

// ConsoleItem is one destination in a console tile's group.
type ConsoleItem struct {
	Href  string `json:"href"`
	Exact bool   `json:"exact,omitempty"`
	Label string `json:"label"`
	Icon  string `json:"icon"`
}

// ConsoleSection is one group of destinations under a console tile.
type ConsoleSection struct {
	ID    string        `json:"id"`
	Label string        `json:"label"`
	Items []ConsoleItem `json:"items"`
}

// ConsoleTile is one app in the console's rail.
//
// Literal says the labels are text to print as they are. Otherwise they are
// translation keys the console carries (cp.app.*, cp.group.*, cp.section.*).
type ConsoleTile struct {
	ID       string           `json:"id"`
	Label    string           `json:"label"`
	Literal  bool             `json:"literal,omitempty"`
	Icon     string           `json:"icon"`
	Order    int              `json:"order"`
	Sections []ConsoleSection `json:"sections"`
}

// ConsoleBaseApp is an app the console ships with.
type ConsoleBaseApp interface {
	ConsoleTile() ConsoleTile
	// Optional apps are installed and removed from the console's App Store;
	// the rest are always on the rail and the store refuses to change them.
	Optional() bool
	// RegisterConsoleRoutes mounts the app's own API at
	// /api/platform/v1/apps/{tile id}, as for a ConsoleApp. The core's base
	// apps mount nothing here: their screens are the operator plane's.
	RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler)
	// ConsoleCapability is the operator capability the tile and its routes
	// need. Empty means any signed-in operator.
	ConsoleCapability() string
}

// StaticConsoleApp is a base app that is only a tile: no routes of its own.
type StaticConsoleApp struct {
	Tile        ConsoleTile
	Installable bool
	Capability  string
}

func (a StaticConsoleApp) ConsoleTile() ConsoleTile                                          { return a.Tile }
func (a StaticConsoleApp) Optional() bool                                                    { return a.Installable }
func (a StaticConsoleApp) RegisterConsoleRoutes(chi.Router, func(http.Handler) http.Handler) {}
func (a StaticConsoleApp) ConsoleCapability() string                                         { return a.Capability }

var consoleBases = struct {
	mu   sync.RWMutex
	apps map[string]ConsoleBaseApp
}{apps: map[string]ConsoleBaseApp{}}

// RegisterConsoleBase adds a base app, replacing any registered under the
// same tile id.
func RegisterConsoleBase(a ConsoleBaseApp) {
	consoleBases.mu.Lock()
	defer consoleBases.mu.Unlock()
	consoleBases.apps[a.ConsoleTile().ID] = a
}

// ConsoleBase returns the base app registered under a tile id.
func ConsoleBase(id string) (ConsoleBaseApp, bool) {
	consoleBases.mu.RLock()
	defer consoleBases.mu.RUnlock()
	a, ok := consoleBases.apps[id]
	return a, ok
}

// ConsoleBases returns every base app in rail order.
func ConsoleBases() []ConsoleBaseApp {
	consoleBases.mu.RLock()
	defer consoleBases.mu.RUnlock()
	out := make([]ConsoleBaseApp, 0, len(consoleBases.apps))
	for _, a := range consoleBases.apps {
		out = append(out, a)
	}
	sort.Slice(out, func(i, j int) bool {
		ti, tj := out[i].ConsoleTile(), out[j].ConsoleTile()
		if ti.Order != tj.Order {
			return ti.Order < tj.Order
		}
		return ti.ID < tj.ID
	})
	return out
}
