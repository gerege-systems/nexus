/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package host

import (
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/tenants"
	workspace "github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/app"
)

// organisationApps lends the console the organisation store's list of what an
// organisation could have, in the console's own type: the console decides which
// of them an organisation is allowed, and the rule for "could have" — the
// workspace surface, and an app this binary runs — stays the store's.
func organisationApps(plane *workspace.Service) func(locale string) []tenants.CatalogApp {
	return func(locale string) []tenants.CatalogApp {
		apps := plane.OrganisationApps(locale)
		out := make([]tenants.CatalogApp, 0, len(apps))
		for _, app := range apps {
			out = append(out, tenants.CatalogApp{ID: app.ID, Slug: app.Slug, Name: app.Name, Default: app.Default})
		}
		return out
	}
}
