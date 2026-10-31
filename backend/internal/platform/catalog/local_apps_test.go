package catalog

import (
	"testing"

	manifest "github.com/gerege-systems/nexus/backend/pkg/catalog"
)

// The registry's catalogue is joined to the deployment's own apps: a local app
// stays, and where both name an id the registry's — the published one — wins.
func TestLocalAppsJoinTheRegistrysCatalogue(t *testing.T) {
	RegisterLocal(manifest.CatalogApp{ID: "test.local.only", Version: "1.0.0"})
	RegisterLocal(manifest.CatalogApp{ID: "test.local.published", Version: "1.0.0"})
	t.Cleanup(func() { registered = nil })

	got := (&Provider{}).withLocal([]manifest.CatalogApp{{ID: "test.local.published", Version: "2.0.0"}, {ID: "test.store.app"}})
	byID := map[string]string{}
	for _, app := range got {
		byID[app.ID] = app.Version
	}
	if len(got) != 3 || byID["test.local.only"] != "1.0.0" || byID["test.local.published"] != "2.0.0" {
		t.Fatalf("joined catalogue: %v", byID)
	}
}
