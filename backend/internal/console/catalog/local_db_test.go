/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package catalog

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/console/operator/optest"
	manifest "github.com/gerege-systems/nexus/backend/pkg/catalog"
)

// An operator who may change the platform adds an app of the global catalogue
// to the local store and takes it out, each in the audit trail; one who may
// only read sees both lists and changes neither.
func TestTheLocalStoreIsFilledFromTheGlobalCatalogue(t *testing.T) {
	pool := optest.Pool(t)
	ctx := context.Background()
	op := operator.New(pool)
	writer, _ := optest.Account(t, pool, operator.RoleOperator)
	reader, _ := optest.Account(t, pool, operator.RoleAuditor)

	suffix := uuid.NewString()[:8]
	orgApp := manifest.CatalogApp{ID: "zz.store.org." + suffix, Slug: "store-org-" + suffix, Name: "Ledger",
		Version: "1.0.0", Manifest: manifest.Manifest{Surfaces: []string{manifest.SurfaceWorkspace}}}
	consoleApp := manifest.CatalogApp{ID: "zz.store.console." + suffix, Slug: "store-console-" + suffix, Name: "Probe",
		Version: "1.0.0", Manifest: manifest.Manifest{Surfaces: []string{manifest.SurfaceConsole}}}
	for _, app := range []manifest.CatalogApp{orgApp, consoleApp} {
		if _, err := pool.Exec(ctx, `INSERT INTO registry.apps (id, slug, name) VALUES ($1, $2, $3)`,
			app.ID, app.Slug, app.Name); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM registry.apps WHERE id = ANY($1)`,
			[]string{orgApp.ID, consoleApp.ID})
	})

	service := New(op, Deps{DB: pool, Catalog: func(context.Context) ([]manifest.CatalogApp, error) {
		return []manifest.CatalogApp{orgApp, consoleApp}, nil
	}})
	router := chi.NewRouter()
	service.Routes(router)
	call := func(account operator.Operator, method, path, body string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(method, path, strings.NewReader(body))
		request = request.WithContext(operator.WithSession(request.Context(), optest.Session(account)))
		recorder := httptest.NewRecorder()
		op.RequireAudit(router).ServeHTTP(recorder, request)
		return recorder
	}
	list := func(path string) map[string]StoreApp {
		recorder := call(reader, http.MethodGet, path, "")
		if recorder.Code != http.StatusOK {
			t.Fatalf("GET %s answered %d: %s", path, recorder.Code, recorder.Body.String())
		}
		var body struct {
			Apps []StoreApp `json:"apps"`
		}
		if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
			t.Fatal(err)
		}
		out := map[string]StoreApp{}
		for _, app := range body.Apps {
			out[app.ID] = app
		}
		return out
	}

	global := list("/catalog/global?kind=organisation&q=ledger")
	if app, ok := global[orgApp.ID]; !ok || app.Local || app.Kind != "organisation" || len(global) != 1 {
		t.Fatalf("the global search for an organisation app answered %+v", global)
	}
	if _, listed := list("/catalog/local")[orgApp.ID]; listed {
		t.Fatal("an app nobody added is in the local store")
	}

	add := `{"app_id":"` + orgApp.ID + `","reason":"the accountants asked"}`
	if code := call(reader, http.MethodPost, "/catalog/local", add).Code; code != http.StatusForbidden {
		t.Errorf("an auditor adding an app answered %d, want 403", code)
	}
	if code := call(writer, http.MethodPost, "/catalog/local", add).Code; code != http.StatusOK {
		t.Fatalf("an operator adding an app answered %d", code)
	}
	if code := call(writer, http.MethodPost, "/catalog/local", `{"app_id":"`+consoleApp.ID+`"}`).Code; code != http.StatusOK {
		t.Fatalf("an operator adding a console app answered %d", code)
	}
	if code := call(writer, http.MethodPost, "/catalog/local", `{"app_id":"zz.nowhere"}`).Code; code != http.StatusNotFound {
		t.Errorf("adding an app the catalogue does not carry answered %d, want 404", code)
	}
	if n := optest.AuditCount(t, pool, writer.ID, "catalog.local_add"); n != 2 {
		t.Errorf("%d catalog.local_add rows, want 2", n)
	}

	local := list("/catalog/local")
	if local[orgApp.ID].Kind != "organisation" || !local[orgApp.ID].Removable || local[consoleApp.ID].Kind != "console" {
		t.Fatalf("the local store holds %+v", local)
	}
	if consoles := list("/catalog/local?kind=console"); len(consoles) != 1 || !consoles[consoleApp.ID].Local {
		t.Fatalf("the console apps of the local store are %+v", consoles)
	}

	remove := "/catalog/local/" + orgApp.ID
	if code := call(reader, http.MethodDelete, remove, `{}`).Code; code != http.StatusForbidden {
		t.Errorf("an auditor removing an app answered %d, want 403", code)
	}
	if code := call(writer, http.MethodDelete, remove, `{"reason":"not used"}`).Code; code != http.StatusOK {
		t.Fatalf("an operator removing an app answered %d", code)
	}
	if code := call(writer, http.MethodDelete, remove, `{}`).Code; code != http.StatusNotFound {
		t.Errorf("removing an app twice answered %d, want 404", code)
	}
	if n := optest.AuditCount(t, pool, writer.ID, "catalog.local_remove"); n != 1 {
		t.Errorf("%d catalog.local_remove rows, want 1", n)
	}
	if _, listed := list("/catalog/local")[orgApp.ID]; listed {
		t.Fatal("a removed app is still in the local store")
	}
}
