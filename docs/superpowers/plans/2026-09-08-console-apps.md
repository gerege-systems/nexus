# Console Apps Implementation Plan

> **Status (2026-09-25):** implemented 2026-09-08 (`71a4e601`, `d9ec6bd5`, `ede15bd5`, migration `00108`, merged in `09bf438b`) and then superseded by [console-store-v2](2026-09-08-console-store-v2.md); the checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The operator console is composed of apps: four built-in ones (Profile, Platform, Organisations, Ops) plus catalogue apps that declare the `operator` surface, installed platform-wide and listed in one App Store screen.

**Architecture:** One catalogue, two surfaces. `pkg/nexus` gains an optional `ConsoleApp` interface a module implements to get a console tile and an API mount under `/api/platform/v1/apps/{id}`. The operator plane owns a new `operator.console_apps` table and an `internal/operator/apps` screen (list, install, upgrade, enable, disable, uninstall, menus). The console's rail is drawn from `GET /apps/menus`; nothing is hard-coded in `Console.tsx` any more.

**Tech Stack:** Go 1.26 (chi, pgx, goose migrations), Next.js/React frontend with vitest, i18n addon dictionaries (`frontend/lib/i18n/addons/cp.ts`).

**Spec:** `docs/superpowers/specs/2026-09-08-console-apps-design.md`

## Global Constraints

- Operator plane must not import `internal/workspace` (`backend/internal/planes_test.go`). `pkg/nexus`, `pkg/catalog`, `internal/kernel/*` are allowed.
- Every text column is `VARCHAR(n)`, never `TEXT` (`backend/db/migrations/schema_hygiene_test.go`).
- Every table is named in `backend/db/migrations/ownership_test.go` (`platformTables`, and `operatorOnlyTables` for the `operator` schema).
- Every write under `/api/platform/v1` must leave an operator audit row or `RequireAudit` answers 500 (`backend/internal/operator/operator/middleware.go:160`).
- Every icon named in Go (`Icon: "…"`) must exist in `backend/internal/workspace/menu/testdata/lucide-icons.txt` and the generated map is refreshed with `cd frontend && npm run icons:generate` (CI runs it with `--check`).
- Golden files are regenerated deliberately: `go test ./pkg/nexus -update`, `AUTH_TEST_DATABASE_URL=… go test ./pkg/host -run TestTheRouteTableIsTheOneOnRecord -update`.
- Go file headers carry the copyright block used everywhere in `backend/` ("Gerege Nexus … All rights reserved.").
- i18n keys are added to `frontend/lib/i18n/addons/cp.ts` with `mn` and `en`.
- Commit messages: Mongolian subject line as the repo does, and end with

  ```
  Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_018g215kepQ6Mkw8dBd3TmTY
  ```
- Local DB for tests: `docker compose up -d postgres` in the repo root, then
  `export DATABASE_URL="postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable" AUTH_TEST_DATABASE_URL="$DATABASE_URL" CONTROLPLANE_TEST_DATABASE_URL="$DATABASE_URL"` and `cd backend && go run ./cmd/migrate up`.

---

## File Structure

**Backend**

| File | Responsibility |
|---|---|
| `backend/pkg/nexus/module.go` | add the `ConsoleApp` interface (SDK) |
| `backend/pkg/nexus/testdata/api.txt` | regenerated API golden |
| `backend/pkg/catalog/manifest.go` | `Surfaces`, surface constants, `HasSurface`, validation |
| `backend/pkg/catalog/contract_test.go` | surface validation tests |
| `backend/db/migrations/00108_the_console_has_apps.sql` | `operator.console_apps` + grants |
| `backend/db/migrations/ownership_test.go` | name the new table |
| `backend/internal/operator/operator/middleware.go` | export `WithSession` for in-process callers and tests |
| `backend/internal/operator/apps/service.go` | `Deps`, `Service`, `New`, `Routes`, `Gate`, `fail` |
| `backend/internal/operator/apps/builtin.go` | the four built-in tiles |
| `backend/internal/operator/apps/store.go` | `List`, `Install`, `Upgrade`, `SetEnabled`, `Uninstall`, `Menus`, `enabled` |
| `backend/internal/operator/apps/handlers.go` | HTTP handlers |
| `backend/internal/operator/apps/apps_db_test.go` | DB tests |
| `backend/internal/operator/service.go` | `ConsoleDeps.Catalog`, wire the screen, mount module console routes |
| `backend/internal/workspace/service.go` | `Catalog()` accessor |
| `backend/pkg/host/server.go` | hand the catalogue to the console |
| `backend/pkg/host/testdata/routes.txt` | regenerated route golden |
| `docs/MODULES.md` | ConsoleApp section |

**Frontend**

| File | Responsibility |
|---|---|
| `frontend/lib/cp.ts` | types and calls for `/apps*` |
| `frontend/components/cp/Console.tsx` | rail from the server; fallback; icons by name |
| `frontend/lib/icons.generated.ts` | regenerated icon map |
| `frontend/app/cp/apps/page.tsx` | the App Store screen |
| `frontend/app/cp/profile/page.tsx` | the Profile app (account, password, eID) |
| `frontend/app/cp/operators/page.tsx` | loses the password/eID buttons and dialogs |
| `frontend/lib/i18n/addons/cp.ts` | new keys |
| `frontend/tests/helpers/fixtures.ts` | `consoleTiles()` fixture |
| `frontend/tests/cp/console-frame.test.tsx` | rail from mocked menus |
| `frontend/tests/cp/apps-store.test.tsx`, `frontend/tests/cp/profile.test.tsx` | new screens |
| `frontend/tests/cp/operators.test.tsx` | drop the moved button |

---

### Task 1: `nexus.ConsoleApp` in the SDK

**Files:**
- Modify: `backend/pkg/nexus/module.go` (after the `AccessPolicy` interface, ~line 250)
- Regenerate: `backend/pkg/nexus/testdata/api.txt`

**Interfaces:**
- Produces: `nexus.ConsoleApp` with `ConsoleMenus() []MenuDefinition`, `RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler)`, `ConsoleCapability() string`.

- [ ] **Step 1: Run the API golden test to see it is green before the change**

Run: `cd backend && go test ./pkg/nexus -run TestTheExportedAPIIsTheOneOnRecord -count=1`
Expected: PASS

- [ ] **Step 2: Add the interface**

Append to `backend/pkg/nexus/module.go` right after the `AccessPolicy` interface:

```go
// ConsoleApp is a module that also has screens in the operator console.
//
// Optional, like AccessPolicy. A module that implements it gets a tile in the
// console's app rail once an operator installs it from the console's own App
// Store, and an API of its own under /api/platform/v1/apps/{id}. A module may
// be console-only: its Menus() are empty and RegisterRoutes is a no-op.
//
// Tenant menus and console menus are deliberately two lists. The same module
// may serve both, but what an organisation's member sees and what a platform
// operator sees are different screens with different gates, and one list
// with a flag on each entry is how the two get mixed up.
type ConsoleApp interface {
	// ConsoleMenus are the tile and its groups. A definition with no Path is a
	// group; a definition whose ParentID names a group is an item in it. Path
	// is a route under /cp/apps/<slug>/…, Icon is a name from the shell's icon
	// map. The tile takes the first group's Icon.
	ConsoleMenus() []MenuDefinition

	// RegisterConsoleRoutes mounts the app's API. r is already at
	// /api/platform/v1/apps/{id}; gate is the operator plane's — a signed-in
	// operator, the app installed and enabled, ConsoleCapability held — and
	// every route must be wrapped in it.
	RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler)

	// ConsoleCapability is one operator capability ("tenant.read",
	// "settings.write" …) every route and the tile of this app need. Empty
	// means any signed-in operator.
	ConsoleCapability() string
}
```

- [ ] **Step 3: Regenerate the API golden and verify**

Run: `cd backend && go test ./pkg/nexus -update -count=1 && go test ./pkg/nexus -count=1`
Expected: both PASS; `git diff pkg/nexus/testdata/api.txt` shows only the three new methods and the type.

- [ ] **Step 4: Commit**

```bash
git add backend/pkg/nexus/module.go backend/pkg/nexus/testdata/api.txt
git commit -m "SDK: nexus.ConsoleApp — модуль операторын консолд tile ба API-тай байж болно"
```

---

### Task 2: Manifest surfaces

**Files:**
- Modify: `backend/pkg/catalog/manifest.go` (Manifest struct ~line 39-58; `ValidateManifest` ~line 219-280)
- Test: `backend/pkg/catalog/contract_test.go`

**Interfaces:**
- Produces: `catalog.SurfaceTenant = "tenant"`, `catalog.SurfaceOperator = "operator"`, `func (m Manifest) HasSurface(surface string) bool`, field `Manifest.Surfaces []string`.

- [ ] **Step 1: Write the failing tests**

Append to `backend/pkg/catalog/contract_test.go`:

```go
// An app says which surfaces it has screens on. Nothing said means the
// organisation's workspace, as every manifest written so far meant; the
// operator surface is a module's alone.
func TestSurfacesAreTenantByDefaultAndOperatorIsForModules(t *testing.T) {
	plain := aManifest()
	if !plain.HasSurface(catalog.SurfaceTenant) || plain.HasSurface(catalog.SurfaceOperator) {
		t.Fatalf("a manifest with no surfaces should be tenant-only, got %v", plain.Surfaces)
	}

	console := aManifest()
	console.Surfaces = []string{catalog.SurfaceOperator}
	if err := catalog.ValidateManifest(console, ""); err != nil {
		t.Fatalf("a module on the operator surface was refused: %v", err)
	}
	if console.HasSurface(catalog.SurfaceTenant) {
		t.Fatal("declaring only the operator surface still claimed the tenant one")
	}

	unknown := aManifest()
	unknown.Surfaces = []string{"kiosk"}
	if err := catalog.ValidateManifest(unknown, ""); err == nil {
		t.Fatal("an unknown surface was accepted")
	}

	external := aManifest()
	external.Type = catalog.TypeExternal
	external.External = &catalog.ExternalSpec{LaunchURL: "https://elsewhere.test/start"}
	external.Surfaces = []string{catalog.SurfaceOperator}
	if err := catalog.ValidateManifest(external, ""); err == nil {
		t.Fatal("an external app was allowed onto the operator console")
	}
}
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd backend && go test ./pkg/catalog -run TestSurfacesAreTenantByDefaultAndOperatorIsForModules -count=1`
Expected: FAIL — `catalog.SurfaceTenant` undefined.

- [ ] **Step 3: Add the field, constants, helper and validation**

In `backend/pkg/catalog/manifest.go`, add to the `Manifest` struct right after `Menus`:

```go
	// Surfaces says where this app has screens: "tenant" — an organisation's
	// workspace, the only surface until 2026-09 — and/or "operator", the
	// platform operator's console. Empty means tenant, so every manifest
	// written before this field existed marshals to the bytes it always did.
	//
	// Only a module may claim the operator surface. An external app runs
	// somewhere else and is reached by handing the user over; presenting it
	// as part of the console would be a claim the platform cannot keep — the
	// same reasoning as Chrome.
	Surfaces []string `json:"surfaces,omitempty"`
```

Add near the `VisibilityPublic` constants:

```go
// The two surfaces an app may have screens on.
const (
	SurfaceTenant   = "tenant"
	SurfaceOperator = "operator"
)

// HasSurface reports whether the app has screens on that surface. A manifest
// that declares nothing is on the tenant surface and nowhere else.
func (m Manifest) HasSurface(surface string) bool {
	if len(m.Surfaces) == 0 {
		return surface == SurfaceTenant
	}
	for _, s := range m.Surfaces {
		if s == surface {
			return true
		}
	}
	return false
}
```

In `ValidateManifest`, after the `m.Order < 0` check add:

```go
	for _, surface := range m.Surfaces {
		switch surface {
		case SurfaceTenant, SurfaceOperator:
		default:
			return fmt.Errorf("app %s declares an unknown surface %q; expected %q or %q",
				m.ID, surface, SurfaceTenant, SurfaceOperator)
		}
	}
```

and inside `case TypeExternal:` add, next to the Chrome refusal:

```go
		if m.HasSurface(SurfaceOperator) {
			return fmt.Errorf("external app %s cannot be on the operator console; it runs somewhere else", m.ID)
		}
```

- [ ] **Step 4: Run the catalog tests**

Run: `cd backend && go test ./pkg/catalog ./internal/kernel/appcatalog -count=1`
Expected: PASS (the appcatalog golden compares bytes of manifests without `surfaces`, which are unchanged thanks to `omitempty`).

- [ ] **Step 5: Commit**

```bash
git add backend/pkg/catalog/manifest.go backend/pkg/catalog/contract_test.go
git commit -m "catalog: manifest-д surfaces — tenant (default) ба operator, operator нь зөвхөн модульд"
```

---

### Task 3: Migration `operator.console_apps`

**Files:**
- Create: `backend/db/migrations/00108_the_console_has_apps.sql`
- Modify: `backend/db/migrations/ownership_test.go` (`platformTables` map ~line 98-130, `operatorOnlyTables` ~line 196)

- [ ] **Step 1: Write the migration**

```sql
-- +goose Up

-- Консол апп-уудаас бүрдэнэ.
--
-- Байгууллагын апп `app_installations`-д (tenant_id NOT NULL) суудаг. Операторын
-- консолын апп нь байгууллагад биш платформд суудаг тул өөрийн хүснэгттэй, ба
-- operator schema-д: operator plane workspace-ийн хүснэгтэд бичдэггүй
-- (internal/planes_test.go). Хэн суулгасныг operator_audit хэлнэ — энд
-- давхардуулахгүй. Цөмийн built-in апп-ууд (профайл, платформ, байгууллагууд,
-- ops) энд мөргүй: тэд үргэлж суусан, устгагддаггүй.
CREATE TABLE operator.console_apps (
    app_id            VARCHAR(128) PRIMARY KEY,
    installed_version VARCHAR(32)  NOT NULL,
    enabled           BOOLEAN      NOT NULL DEFAULT TRUE,
    installed_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON operator.console_apps TO gerege_nexus_operator;

-- +goose Down
DROP TABLE IF EXISTS operator.console_apps;
```

- [ ] **Step 2: Name the table for the ownership test**

In `backend/db/migrations/ownership_test.go` add to `platformTables` (keep the map's alphabetical order, near `"credential_grants"`):

```go
	"console_apps":              {"operator", "console apps"},
```

and to `operatorOnlyTables`:

```go
	"console_apps":              true,
```

- [ ] **Step 3: Apply and test**

Run:
```bash
cd backend && go run ./cmd/migrate up && go test ./db/migrations -count=1
```
Expected: `goose: successfully migrated database to version: 108`; tests PASS (ownership, schema hygiene, recreated database).

- [ ] **Step 4: Commit**

```bash
git add backend/db/migrations/00108_the_console_has_apps.sql backend/db/migrations/ownership_test.go
git commit -m "db: operator.console_apps — консолын апп платформд суудаг"
```

---

### Task 4: `operator.WithSession` and the apps screen skeleton with built-ins

**Files:**
- Modify: `backend/internal/operator/operator/middleware.go` (next to `SessionFrom`, line 20)
- Create: `backend/internal/operator/apps/service.go`
- Create: `backend/internal/operator/apps/builtin.go`
- Create: `backend/internal/operator/apps/apps_db_test.go`

**Interfaces:**
- Produces: `operator.WithSession(ctx, sess) context.Context`; package `apps` with `Deps{DB *pgxpool.Pool; Catalog func(context.Context) ([]catalog.CatalogApp, error)}`, `New(op *operator.Console, deps Deps) *Service`, types `Item`, `Section`, `Tile`, `var Builtins []Tile`, `const BuiltinPrefix = "nexus.console."`, `func IsBuiltin(id string) bool`.

- [ ] **Step 1: Export a way to put a session on a context**

In `backend/internal/operator/operator/middleware.go` add after `SessionFrom`:

```go
// WithSession puts a resolved session on a context, for callers inside the
// process — a screen's test exercising a gate without a cookie — that have
// already proved who the operator is. RequireOperator is what does it for a
// request.
func WithSession(ctx context.Context, sess Session) context.Context {
	return context.WithValue(ctx, sessionKey{}, sess)
}
```

Then replace the unexported test helper: in `backend/internal/operator/operator/operator_db_test.go` delete `func withSession(...)` and replace every `withSession(` call in that package's tests with `WithSession(`.

Run: `cd backend && go build ./... && go vet ./internal/operator/operator/`
Expected: clean.

- [ ] **Step 2: Write the failing test for the built-ins**

Create `backend/internal/operator/apps/apps_db_test.go`:

```go
package apps

import (
	"context"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator/optest"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"
	"github.com/jackc/pgx/v5/pgxpool"
)

// screen builds the apps screen over a catalogue the test hands in.
func screen(t *testing.T, pool *pgxpool.Pool, entries []catalog.CatalogApp) (*Service, operator.Session) {
	t.Helper()
	op := operator.New(pool)
	account, _ := optest.Account(t, pool, operator.RoleSuperadmin)
	return New(op, Deps{DB: pool, Catalog: func(context.Context) ([]catalog.CatalogApp, error) { return entries, nil }}),
		optest.Session(account)
}

// The console's own screens are apps too: always present, never installed.
func TestTheFourBuiltinAppsAreAlwaysThere(t *testing.T) {
	pool := optest.Pool(t)
	service, sess := screen(t, pool, nil)

	tiles, err := service.Menus(context.Background(), sess, "mn")
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	want := []string{"nexus.console.profile", "nexus.console.platform", "nexus.console.tenants", "nexus.console.ops"}
	if len(tiles) != len(want) {
		t.Fatalf("got %d tiles, want %d: %+v", len(tiles), len(want), tiles)
	}
	for i, id := range want {
		if tiles[i].ID != id {
			t.Fatalf("tile %d is %s, want %s", i, tiles[i].ID, id)
		}
		if tiles[i].Literal {
			t.Fatalf("built-in %s should label itself by translation key", id)
		}
	}
	if tiles[0].Sections[0].Items[0].Href != "/cp/profile" {
		t.Fatalf("the profile app does not lead to /cp/profile: %+v", tiles[0])
	}
}
```

- [ ] **Step 3: Run it to see it fail**

Run: `cd backend && go test ./internal/operator/apps -run TestTheFourBuiltinAppsAreAlwaysThere -count=1`
Expected: FAIL to compile — package does not exist.

- [ ] **Step 4: Write the service skeleton**

Create `backend/internal/operator/apps/service.go`:

```go
/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The console's App Store, and the apps the console is made of.
 *
 * The organisation's store installs an app into one tenant (app_installations,
 * internal/workspace/appinstall). This screen installs an app into the platform:
 * a module that implements nexus.ConsoleApp gets a tile in the operator
 * console's rail and an API under /api/platform/v1/apps/{id}. The four screens
 * the console has always had are apps of the same shape — built in, always
 * present, never installed — so the rail has one source and the store shows
 * everything an operator can reach.
 */

package apps

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/memo"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Deps are what this screen needs of the deployment.
type Deps struct {
	DB *pgxpool.Pool
	// Catalog is the deployment's catalogue, the same one the organisation's
	// store reads. The operator plane cannot import the workspace's provider,
	// so pkg/host hands the call over.
	Catalog func(context.Context) ([]catalog.CatalogApp, error)
}

// Service is this screen.
type Service struct {
	op      *operator.Console
	db      *pgxpool.Pool
	catalog func(context.Context) ([]catalog.CatalogApp, error)
	// gate remembers "installed and enabled" per app for a short while: it is
	// asked on every request a console app serves and changes when an operator
	// presses a button. Forgotten on every change made through this screen.
	gate *memo.Cache[bool]
}

// gateTTL is how stale an answer may be after a change made elsewhere — a
// second instance of the API, or a row edited by hand.
const gateTTL = 30 * time.Second

// New builds the screen. It performs no I/O.
func New(op *operator.Console, deps Deps) *Service {
	return &Service{op: op, db: deps.DB, catalog: deps.Catalog, gate: memo.New[bool](gateTTL)}
}

// Item is one destination in a tile's group.
type Item struct {
	Href  string `json:"href"`
	Exact bool   `json:"exact,omitempty"`
	Label string `json:"label"`
	Icon  string `json:"icon"`
}

// Section is one group of destinations under a tile.
type Section struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Items []Item `json:"items"`
}

// Tile is one app in the console's rail.
//
// Literal says the labels are text to print as they are. A built-in tile's
// labels are translation keys the console already carries (cp.app.*,
// cp.group.*, cp.section.*); a catalogue app's are whatever the module said.
type Tile struct {
	ID       string    `json:"id"`
	Label    string    `json:"label"`
	Literal  bool      `json:"literal,omitempty"`
	Icon     string    `json:"icon"`
	Order    int       `json:"order"`
	Sections []Section `json:"sections"`
}

var (
	ErrBuiltin      = errors.New("that app is part of the console and cannot be changed")
	ErrNotInCatalog = errors.New("that app is not in the catalogue, or has no operator surface")
	ErrNotRunnable  = errors.New("that app is not compiled into this deployment")
	ErrNotInstalled = errors.New("that app is not installed")
)

func fail(w http.ResponseWriter, err error, doing string) {
	switch {
	case errors.Is(err, ErrBuiltin), errors.Is(err, ErrNotInCatalog), errors.Is(err, ErrNotRunnable):
		httpx.Error(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, ErrNotInstalled):
		httpx.Error(w, http.StatusNotFound, err.Error())
	default:
		operator.Fail(w, err, doing)
	}
}
```

(`httpx` is `github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx`; add it to the imports above.)

- [ ] **Step 5: Write the built-ins**

Create `backend/internal/operator/apps/builtin.go` — the content of the console's former `APPS` array, plus the Profile app and the store entry:

```go
/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The apps the console is made of.
 *
 * These four used to be an array in frontend/components/cp/Console.tsx. They are
 * here so the rail has one source — this screen's GET /apps/menus — and so the
 * store can list them beside the apps a distribution adds. Labels are the
 * console's translation keys; the frontend still owns the words.
 */

package apps

import "strings"

// BuiltinPrefix is what every built-in app's id starts with.
const BuiltinPrefix = "nexus.console."

// IsBuiltin reports whether an id names one of the console's own apps.
func IsBuiltin(id string) bool { return strings.HasPrefix(id, BuiltinPrefix) }

// Builtins are the console's own apps, in rail order. Icon names are checked
// against the lucide export by internal/workspace/menu/icons_test.go and
// drawn by frontend/lib/icons.generated.ts (npm run icons:generate).
var Builtins = []Tile{
	{
		ID: BuiltinPrefix + "profile", Label: "cp.app.profile", Icon: "circle-user", Order: 0,
		Sections: []Section{
			{ID: "cp.group.account", Label: "cp.group.account", Items: []Item{
				{Href: "/cp/profile", Label: "cp.section.profile", Icon: "circle-user"},
			}},
		},
	},
	{
		ID: BuiltinPrefix + "platform", Label: "cp.app.platform", Icon: "layout-grid", Order: 10,
		Sections: []Section{
			{ID: "cp.group.watch", Label: "cp.group.watch", Items: []Item{
				{Href: "/cp", Exact: true, Label: "cp.section.health", Icon: "activity"},
			}},
			{ID: "cp.group.platform", Label: "cp.group.platform", Items: []Item{
				{Href: "/cp/config", Label: "cp.section.config", Icon: "sliders-horizontal"},
				{Href: "/cp/apps", Label: "cp.section.store", Icon: "store"},
				{Href: "/cp/announcements", Label: "cp.section.announcements", Icon: "megaphone"},
				{Href: "/cp/assistant", Label: "cp.section.assistant", Icon: "brain-circuit"},
				{Href: "/cp/email-verification", Label: "cp.section.verifications", Icon: "mail-check"},
			}},
			{ID: "cp.group.people", Label: "cp.group.people", Items: []Item{
				{Href: "/cp/people", Label: "cp.section.people", Icon: "users"},
			}},
			{ID: "cp.group.investigation", Label: "cp.group.investigation", Items: []Item{
				{Href: "/cp/audit", Label: "cp.section.audit", Icon: "scroll-text"},
				{Href: "/cp/operators", Label: "cp.section.operators", Icon: "shield-check"},
			}},
		},
	},
	{
		ID: BuiltinPrefix + "tenants", Label: "cp.app.tenants", Icon: "building-2", Order: 20,
		Sections: []Section{
			{ID: "cp.group.organisations", Label: "cp.group.organisations", Items: []Item{
				{Href: "/cp/tenants", Label: "cp.section.tenants", Icon: "building-2"},
				{Href: "/cp/support", Label: "cp.section.support", Icon: "life-buoy"},
				{Href: "/cp/approvals", Label: "cp.section.approvals", Icon: "check-check"},
			}},
			{ID: "cp.group.entitlements", Label: "cp.group.entitlements", Items: []Item{
				{Href: "/cp/quotas", Label: "cp.section.quotas", Icon: "scale"},
				{Href: "/cp/installations", Label: "cp.section.installations", Icon: "package-check"},
			}},
		},
	},
	{
		ID: BuiltinPrefix + "ops", Label: "cp.app.ops", Icon: "server-cog", Order: 30,
		Sections: []Section{
			{ID: "cp.group.monitor", Label: "cp.group.monitor", Items: []Item{
				{Href: "/cp/ops", Exact: true, Label: "cp.section.metrics", Icon: "gauge"},
				{Href: "/cp/ops/alerts", Label: "cp.section.alerts", Icon: "bell-ring"},
				{Href: "/cp/ops/jobs", Label: "cp.section.jobs", Icon: "timer"},
			}},
			{ID: "cp.group.report", Label: "cp.group.report", Items: []Item{
				{Href: "/cp/ops/usage", Label: "cp.section.usage", Icon: "bar-chart-3"},
				{Href: "/cp/ops/schedules", Label: "cp.section.schedules", Icon: "calendar-clock"},
			}},
			{ID: "cp.group.backup", Label: "cp.group.backup", Items: []Item{
				{Href: "/cp/ops/backups", Label: "cp.section.backups", Icon: "database-backup"},
			}},
		},
	},
}
```

- [ ] **Step 6: Write the minimal `Menus` so the test passes**

Create `backend/internal/operator/apps/store.go` with, for now, only:

```go
/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package apps

import (
	"context"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
)

// Menus are the tiles this operator's rail shows: the built-ins first, then
// every installed and enabled catalogue app whose capability the operator's
// role holds. Task 5 adds the catalogue half.
func (s *Service) Menus(ctx context.Context, sess operator.Session, locale string) ([]Tile, error) {
	tiles := make([]Tile, 0, len(Builtins))
	tiles = append(tiles, Builtins...)
	return tiles, nil
}
```

- [ ] **Step 7: Run the test**

Run: `cd backend && go test ./internal/operator/apps -run TestTheFourBuiltinAppsAreAlwaysThere -count=1`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add backend/internal/operator/operator/middleware.go backend/internal/operator/operator/operator_db_test.go backend/internal/operator/apps
git commit -m "console apps: дэлгэцийн араг яс ба дөрвөн built-in апп (профайл, платформ, байгууллагууд, ops)"
```

---

### Task 5: Store operations and menus for catalogue apps

**Files:**
- Modify: `backend/internal/operator/apps/store.go`
- Test: `backend/internal/operator/apps/apps_db_test.go`

**Interfaces:**
- Produces: `Listed` type; `(*Service).List(ctx) ([]Listed, error)`, `Install(ctx, sess, id, reason) error`, `Upgrade(...)`, `SetEnabled(ctx, sess, id string, enabled bool, reason string) error`, `Uninstall(ctx, sess, id, reason) error`, `enabled(ctx, id) (bool, error)`; `Menus` now includes catalogue apps.

- [ ] **Step 1: Write the failing tests**

Append to `backend/internal/operator/apps/apps_db_test.go`:

```go
import (
	"net/http"
	"time"

	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
)

// fakeApp is a module with console screens, registered for one test.
type fakeApp struct{ id, capability string }

func (f fakeApp) ID() string                                 { return f.id }
func (f fakeApp) Name() string                               { return "Fake console app" }
func (f fakeApp) Version() string                            { return "1.0.0" }
func (f fakeApp) Dependencies() []nexus.Dependency           { return nil }
func (f fakeApp) Permissions() []nexus.PermissionDefinition  { return nil }
func (f fakeApp) Menus() []nexus.MenuDefinition              { return nil }
func (f fakeApp) RegisterRoutes(chi.Router, func(http.Handler) http.Handler) {}
func (f fakeApp) ConsoleCapability() string                  { return f.capability }
func (f fakeApp) RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler) {
	r.With(gate).Get("/ping", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
}
func (f fakeApp) ConsoleMenus() []nexus.MenuDefinition {
	return []nexus.MenuDefinition{
		{ID: "fake_home", Label: "Fake", Icon: "package", Order: 1},
		{ID: "fake_list", ParentID: "fake_home", Label: "Everything", Path: "/cp/apps/fake", Icon: "package"},
	}
}

func catalogWith(id string, surfaces ...string) []catalog.CatalogApp {
	return []catalog.CatalogApp{{
		ID: id, Slug: "fake", Name: "Fake console app", Version: "1.0.0",
		Manifest: catalog.Manifest{ID: id, Name: "Fake console app", Version: "1.0.0", Surfaces: surfaces},
	}}
}

func forgetApp(t *testing.T, pool *pgxpool.Pool, id string) {
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM operator.console_apps WHERE app_id = $1`, id)
	})
}

// Installing needs three things to agree: the catalogue offers it on the
// operator surface, the binary carries it, and it is not one of the console's
// own. Then it is in the rail, and disabling takes it out again.
func TestACatalogueAppIsInstalledIntoTheRail(t *testing.T) {
	pool := optest.Pool(t)
	id := "test.console.fake." + time.Now().Format("150405.000")
	nexus.Register(fakeApp{id: id})
	service, sess := screen(t, pool, catalogWith(id, catalog.SurfaceOperator))
	forgetApp(t, pool, id)
	ctx := context.Background()

	listed, err := service.List(ctx)
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	var seen bool
	for _, app := range listed {
		if app.ID == id {
			seen = true
			if !app.Runnable || app.Installed || app.Builtin {
				t.Fatalf("before install the app should be runnable, not installed, not built in: %+v", app)
			}
		}
	}
	if !seen {
		t.Fatal("the catalogue app was not listed")
	}

	if err := service.Install(ctx, sess, id, "prove the store installs"); err != nil {
		t.Fatalf("install: %v", err)
	}
	if optest.AuditCount(t, pool, sess.ID, "operator.app.install") != 1 {
		t.Fatal("installing left no audit row")
	}
	tiles, err := service.Menus(ctx, sess, "mn")
	if err != nil {
		t.Fatalf("menus: %v", err)
	}
	last := tiles[len(tiles)-1]
	if last.ID != id || !last.Literal || last.Icon != "package" || last.Sections[0].Items[0].Href != "/cp/apps/fake" {
		t.Fatalf("the installed app is not the last tile as expected: %+v", last)
	}

	if err := service.SetEnabled(ctx, sess, id, false, "prove disabling"); err != nil {
		t.Fatalf("disable: %v", err)
	}
	tiles, _ = service.Menus(ctx, sess, "mn")
	if tiles[len(tiles)-1].ID == id {
		t.Fatal("a disabled app is still in the rail")
	}
	if err := service.Uninstall(ctx, sess, id, "prove uninstalling"); err != nil {
		t.Fatalf("uninstall: %v", err)
	}
	if on, _ := service.enabled(ctx, id); on {
		t.Fatal("an uninstalled app still counts as enabled")
	}
}

func TestTheStoreRefusesWhatItCannotInstall(t *testing.T) {
	pool := optest.Pool(t)
	notCompiled := "test.console.absent." + time.Now().Format("150405.000")
	service, sess := screen(t, pool, catalogWith(notCompiled, catalog.SurfaceOperator))
	ctx := context.Background()

	if err := service.Install(ctx, sess, BuiltinPrefix+"platform", "why"); !errors.Is(err, ErrBuiltin) {
		t.Fatalf("installing a built-in answered %v, want ErrBuiltin", err)
	}
	if err := service.Install(ctx, sess, notCompiled, "why"); !errors.Is(err, ErrNotRunnable) {
		t.Fatalf("installing an app the binary lacks answered %v, want ErrNotRunnable", err)
	}
	if err := service.Install(ctx, sess, "test.console.nowhere", "why"); !errors.Is(err, ErrNotInCatalog) {
		t.Fatalf("installing an unknown app answered %v, want ErrNotInCatalog", err)
	}
	if err := service.Install(ctx, sess, notCompiled, ""); !errors.Is(err, operator.ErrReasonRequired) {
		t.Fatalf("installing without a reason answered %v", err)
	}
}
```

(Merge the new `import` block into the file's existing one: add `"errors"`, `"net/http"`, `"time"`, `nexus`, `chi`.)

- [ ] **Step 2: Run to see them fail**

Run: `cd backend && go test ./internal/operator/apps -count=1`
Expected: FAIL — `service.List`, `Install` … undefined.

- [ ] **Step 3: Implement the store**

Replace `backend/internal/operator/apps/store.go` with:

```go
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

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/jackc/pgx/v5"
)

// Listed is one row of the store: a built-in, or a catalogue app on the
// operator surface, with what this deployment can and has done with it.
type Listed struct {
	ID          string `json:"id"`
	Slug        string `json:"slug"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Version     string `json:"version"`
	// Builtin apps are the console's own: always installed, never changed.
	Builtin bool `json:"builtin"`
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
		if app.Manifest.HasSurface(catalog.SurfaceOperator) {
			out = append(out, app)
		}
	}
	return out, nil
}

// List is the store's table.
func (s *Service) List(ctx context.Context) ([]Listed, error) {
	offered, err := s.offered(ctx)
	if err != nil {
		return nil, err
	}
	installed, err := s.rows(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]Listed, 0, len(Builtins)+len(offered))
	for _, b := range Builtins {
		out = append(out, Listed{ID: b.ID, Slug: b.ID[len(BuiltinPrefix):], Name: b.Label, Builtin: true, Runnable: true, Installed: true, Enabled: true})
	}
	for _, app := range offered {
		_, runnable := consoleApp(app.ID)
		r, has := installed[app.ID]
		out = append(out, Listed{
			ID: app.ID, Slug: app.Slug, Name: app.Name, Description: app.Description, Version: app.Version,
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
	s.gate.InvalidatePrefix(id)
	return err
}

// Install puts a catalogue app into the rail.
func (s *Service) Install(ctx context.Context, sess operator.Session, id, reason string) error {
	if reason == "" {
		return operator.ErrReasonRequired
	}
	app, err := s.entry(ctx, id)
	if err != nil {
		return err
	}
	if _, runnable := consoleApp(id); !runnable {
		return ErrNotRunnable
	}
	return s.change(ctx, sess, "operator.app.install", id, reason, map[string]any{"version": app.Version},
		func(ctx context.Context, tx pgx.Tx) error {
			_, err := tx.Exec(ctx,
				`INSERT INTO operator.console_apps (app_id, installed_version)
				 VALUES ($1, $2)
				 ON CONFLICT (app_id) DO UPDATE SET installed_version = EXCLUDED.installed_version,
				     enabled = TRUE, updated_at = NOW()`, id, app.Version)
			return err
		})
}

// Upgrade moves an installed app to the catalogue's version.
func (s *Service) Upgrade(ctx context.Context, sess operator.Session, id, reason string) error {
	if reason == "" {
		return operator.ErrReasonRequired
	}
	app, err := s.entry(ctx, id)
	if err != nil {
		return err
	}
	return s.change(ctx, sess, "operator.app.upgrade", id, reason, map[string]any{"version": app.Version},
		func(ctx context.Context, tx pgx.Tx) error {
			tag, err := tx.Exec(ctx,
				`UPDATE operator.console_apps SET installed_version = $2, updated_at = NOW() WHERE app_id = $1`,
				id, app.Version)
			if err == nil && tag.RowsAffected() == 0 {
				return ErrNotInstalled
			}
			return err
		})
}

// SetEnabled switches an installed app on or off without forgetting it.
func (s *Service) SetEnabled(ctx context.Context, sess operator.Session, id string, enabled bool, reason string) error {
	if reason == "" {
		return operator.ErrReasonRequired
	}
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
	if reason == "" {
		return operator.ErrReasonRequired
	}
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

// tileOf shapes a module's console menus into a tile. Groups are the
// definitions without a path; items hang off them by ParentID. An item with
// no group goes into a group named after the app.
func tileOf(app catalog.CatalogApp, m nexus.ConsoleApp, locale string) Tile {
	name := app.Name
	if tr, ok := app.Translations[locale]; ok && tr.Name != "" {
		name = tr.Name
	}
	tile := Tile{ID: app.ID, Label: name, Literal: true, Icon: "package", Order: 100 + app.Manifest.Order}
	index := map[string]int{}
	for _, def := range m.ConsoleMenus() {
		if def.Path == "" && def.ExternalURL == "" {
			if len(tile.Sections) == 0 && def.Icon != "" {
				tile.Icon = def.Icon
			}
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
			tile.Sections = append(tile.Sections, Section{ID: app.ID, Label: name})
			at = len(tile.Sections) - 1
			index[def.ParentID] = at
		}
		tile.Sections[at].Items = append(tile.Sections[at].Items, Item{Href: def.Path, Label: def.Label, Icon: def.Icon})
	}
	return tile
}

// Menus are the tiles this operator's rail shows: the built-ins, then every
// installed and enabled catalogue app whose capability the role holds.
func (s *Service) Menus(ctx context.Context, sess operator.Session, locale string) ([]Tile, error) {
	tiles := append([]Tile{}, Builtins...)
	offered, err := s.offered(ctx)
	if err != nil {
		return nil, err
	}
	installed, err := s.rows(ctx)
	if err != nil {
		return nil, err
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
		tiles = append(tiles, tileOf(app, m, locale))
	}
	sort.SliceStable(tiles, func(i, j int) bool { return tiles[i].Order < tiles[j].Order })
	return tiles, nil
}
```

- [ ] **Step 4: Run the tests**

Run: `cd backend && go test ./internal/operator/apps -count=1 -v 2>&1 | grep -E "^(--- |ok|FAIL)"`
Expected: all three tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/internal/operator/apps
git commit -m "console apps: store — суулгах, шинэчлэх, асаах/унтраах, устгах; rail-ийн цэс"
```

---

### Task 6: The gate

**Files:**
- Modify: `backend/internal/operator/apps/service.go` (add `Gate`)
- Test: `backend/internal/operator/apps/apps_db_test.go`

**Interfaces:**
- Produces: `(*Service).Gate(appID, capability string) func(http.Handler) http.Handler`.

- [ ] **Step 1: Write the failing test**

Append to `apps_db_test.go`:

```go
import (
	"net/http/httptest"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
)

// The gate is what stands between an operator and an app's API: the app must
// be installed and on, and the operator's role must hold the app's capability.
func TestTheGateOpensOnlyForAnInstalledAppAndAnEntitledRole(t *testing.T) {
	pool := optest.Pool(t)
	id := "test.console.gated." + time.Now().Format("150405.000")
	nexus.Register(fakeApp{id: id, capability: string(operator.CapSettingsWrite)})
	service, superadmin := screen(t, pool, catalogWith(id, catalog.SurfaceOperator))
	forgetApp(t, pool, id)
	auditor, _ := optest.Account(t, pool, operator.RoleAuditor)

	ping := func(sess operator.Session) int {
		handler := service.Gate(id, string(operator.CapSettingsWrite))(
			http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) }))
		req := httptest.NewRequest(http.MethodGet, "/api/platform/v1/apps/"+id+"/ping", nil)
		req = req.WithContext(operator.WithSession(req.Context(), sess))
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec.Code
	}

	if got := ping(superadmin); got != http.StatusForbidden {
		t.Fatalf("an uninstalled app answered %d, want 403", got)
	}
	if err := service.Install(context.Background(), superadmin, id, "open the gate"); err != nil {
		t.Fatalf("install: %v", err)
	}
	if got := ping(superadmin); got != http.StatusOK {
		t.Fatalf("an installed app answered %d for a superadmin, want 200", got)
	}
	if got := ping(optest.Session(auditor)); got != http.StatusForbidden {
		t.Fatalf("an auditor without settings.write got %d, want 403", got)
	}
	if err := service.SetEnabled(context.Background(), superadmin, id, false, "close the gate"); err != nil {
		t.Fatalf("disable: %v", err)
	}
	if got := ping(superadmin); got != http.StatusForbidden {
		t.Fatalf("a disabled app answered %d, want 403", got)
	}
}
```

(Remove the `httpx` import from that block if unused after writing.)

- [ ] **Step 2: Run to see it fail**

Run: `cd backend && go test ./internal/operator/apps -run TestTheGateOpens -count=1`
Expected: FAIL — `service.Gate` undefined.

- [ ] **Step 3: Implement the gate**

Append to `backend/internal/operator/apps/service.go`:

```go
// Gate wraps every route a console app registers. Three questions, in the
// order they are cheapest to answer: is the module switched off platform-wide
// (the kill switch every module has), is the app installed and on, and does
// this operator's role hold the app's capability.
func (s *Service) Gate(appID, capability string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			sess, ok := operator.SessionFrom(r.Context())
			if !ok {
				httpx.Error(w, http.StatusUnauthorized, "unauthorized")
				return
			}
			if flags.Enabled(r.Context(), flags.ModuleKillSwitch(appID)) {
				httpx.Error(w, http.StatusServiceUnavailable, "this app is switched off for the moment")
				return
			}
			on, err := s.enabled(r.Context(), appID)
			if err != nil {
				slog.Error("control plane: could not check a console app", "app_id", appID, "error", err)
				httpx.Error(w, http.StatusInternalServerError, "could not check the app")
				return
			}
			if !on {
				httpx.Error(w, http.StatusForbidden, "app "+appID+" is not installed or enabled on this console")
				return
			}
			if capability != "" && !sess.Role.Can(operator.Capability(capability)) {
				httpx.Error(w, http.StatusForbidden, "your role may not use this app")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
```

Add imports `"log/slog"` and `"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/flags"`.

- [ ] **Step 4: Run the package tests**

Run: `cd backend && go vet ./internal/operator/apps && go test ./internal/operator/apps -count=1`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/internal/operator/apps
git commit -m "console apps: gate — kill switch, суусан-идэвхтэй, role-ийн capability"
```

---

### Task 7: Handlers, routes, wiring, goldens

**Files:**
- Create: `backend/internal/operator/apps/handlers.go`
- Modify: `backend/internal/operator/service.go` (`ConsoleDeps` ~line 86-125, `Service` struct ~line 130-152, `New` ~line 157-210, `console()` ~line 280-315)
- Modify: `backend/internal/workspace/service.go` (next to `CatalogStatus()` ~line 609)
- Modify: `backend/pkg/host/server.go` (`core.ConsoleDeps{…}` ~line 104)
- Regenerate: `backend/pkg/host/testdata/routes.txt`

**Interfaces:**
- Produces HTTP: `GET /apps`, `GET /apps/menus`, `POST /apps/{id}/install|upgrade|enable|disable`, `DELETE /apps/{id}`, plus `/apps/{id}/*` per compiled-in `nexus.ConsoleApp`.
- Produces: `(*workspace.Service).Catalog() *appcatalog.Provider`; `ConsoleDeps.Catalog func(context.Context) ([]catalog.CatalogApp, error)`.

- [ ] **Step 1: Write the handlers**

Create `backend/internal/operator/apps/handlers.go`:

```go
/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package apps

import (
	"net/http"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/httpx"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/operator"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
)

func (s *Service) handleList(w http.ResponseWriter, r *http.Request) {
	listed, err := s.List(r.Context())
	if err != nil {
		fail(w, err, "could not read the apps")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"apps": listed})
}

func (s *Service) handleMenus(w http.ResponseWriter, r *http.Request) {
	sess, _ := operator.SessionFrom(r.Context())
	tiles, err := s.Menus(r.Context(), sess, nexus.LocaleFromRequest(r))
	if err != nil {
		fail(w, err, "could not read the console's apps")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"apps": tiles})
}

// reasoned runs one write with the body's reason and answers "saved".
func (s *Service) reasoned(doing string, act func(r *http.Request, sess operator.Session, id, reason string) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sess, _ := operator.SessionFrom(r.Context())
		var body operator.Reasoned
		if !operator.Decode(w, r, &body) {
			return
		}
		if err := act(r, sess, chi.URLParam(r, "id"), body.Reason); err != nil {
			fail(w, err, doing)
			return
		}
		httpx.JSON(w, http.StatusOK, map[string]string{"status": "saved"})
	}
}

// Routes are this screen's. Reading is every operator's; every write asks for
// settings.write — installing an app changes what the platform shows, not what
// it runs — and the second factor, like the rest of the platform's configuration.
func (s *Service) Routes(r chi.Router) {
	r.Get("/apps", s.handleList)
	r.Get("/apps/menus", s.handleMenus)
	write := r.With(s.op.RequireCapability(operator.CapSettingsWrite), s.op.RequireStepUp)
	write.Post("/apps/{id}/install", s.reasoned("could not install the app",
		func(r *http.Request, sess operator.Session, id, reason string) error { return s.Install(r.Context(), sess, id, reason) }))
	write.Post("/apps/{id}/upgrade", s.reasoned("could not upgrade the app",
		func(r *http.Request, sess operator.Session, id, reason string) error { return s.Upgrade(r.Context(), sess, id, reason) }))
	write.Post("/apps/{id}/enable", s.reasoned("could not enable the app",
		func(r *http.Request, sess operator.Session, id, reason string) error { return s.SetEnabled(r.Context(), sess, id, true, reason) }))
	write.Post("/apps/{id}/disable", s.reasoned("could not disable the app",
		func(r *http.Request, sess operator.Session, id, reason string) error { return s.SetEnabled(r.Context(), sess, id, false, reason) }))
	write.Delete("/apps/{id}", s.reasoned("could not uninstall the app",
		func(r *http.Request, sess operator.Session, id, reason string) error { return s.Uninstall(r.Context(), sess, id, reason) }))
}

// MountModules mounts every compiled-in console app's API under
// /apps/{its id}, behind this screen's gate. Called by the console after Routes,
// in the same signed-in group: chi matches a literal segment before a
// parameter, so an app id never collides with /apps/{id}/install.
func (s *Service) MountModules(r chi.Router) {
	for _, m := range nexus.List() {
		app, ok := m.(nexus.ConsoleApp)
		if !ok {
			continue
		}
		id := m.ID()
		r.Route("/apps/"+id, func(r chi.Router) {
			app.RegisterConsoleRoutes(r, s.Gate(id, app.ConsoleCapability()))
		})
	}
}
```

- [ ] **Step 2: Wire the screen into the console**

In `backend/internal/operator/service.go`:

Add to the imports: `"github.com/gerege-systems/nexus-gerege-private/backend/internal/operator/apps"` and `"github.com/gerege-systems/nexus-gerege-private/backend/pkg/catalog"`.

Add to `ConsoleDeps` (after `EID`):

```go
	// Catalog is the deployment's app catalogue, the same one the
	// organisation's store reads, for the console's own App Store.
	Catalog func(context.Context) ([]catalog.CatalogApp, error)
```

Add to the `Service` struct: `apps *apps.Service`.

In `New`, add to the returned struct literal: `apps: apps.New(op, apps.Deps{DB: db, Catalog: deps.Catalog}),`.

In `console()`, inside the `signedIn` group after `s.ca.Routes(signedIn)` was (now the last `.Routes` call, `s.verifications.Routes(signedIn)`), add:

```go
		// The console's App Store, then the apps it has installed: every
		// compiled-in nexus.ConsoleApp gets /apps/{id}/* behind the gate.
		s.apps.Routes(signedIn)
		s.apps.MountModules(signedIn)
```

A nil `Catalog` (tests that build the console without one) must not panic: in `apps.New`, if `deps.Catalog == nil` set `catalog: func(context.Context) ([]catalog.CatalogApp, error) { return nil, nil }`.

- [ ] **Step 3: Expose the catalogue from the workspace and hand it over in host**

In `backend/internal/workspace/service.go`, next to `CatalogStatus()`:

```go
// Catalog is the deployment's app catalogue, lent to the console through pkg/host.
func (s *Service) Catalog() *appcatalog.Provider { return s.catalogSource }
```

In `backend/pkg/host/server.go`, add to `core.ConsoleDeps{…}`:

```go
		Catalog:         tenantPlane.Catalog().ListApps,
```

- [ ] **Step 4: Build, regenerate the route golden, run the plane and host tests**

Run:
```bash
cd backend && gofmt -l . ; go build ./... && go vet ./internal/operator/... ./pkg/host/ \
 && go test ./pkg/host -run TestTheRouteTableIsTheOneOnRecord -update -count=1 \
 && git diff --stat pkg/host/testdata/routes.txt \
 && go test ./pkg/host ./internal ./internal/operator/... -count=1 2>&1 | grep -v "no test files" | grep -v "^ok"; echo DONE
```
Expected: golden gains `GET /api/platform/v1/apps`, `GET /api/platform/v1/apps/menus`, `POST …/apps/{id}/install|upgrade|enable|disable`, `DELETE …/apps/{id}`; no FAIL lines; `TestEveryRouteIsGatedUnlessItIsOnThePublicList` passes (all new routes 401 without a session).

- [ ] **Step 5: Commit**

```bash
git add backend/internal/operator/apps backend/internal/operator/service.go backend/internal/workspace/service.go backend/pkg/host/server.go backend/pkg/host/testdata/routes.txt
git commit -m "console apps: замууд, консолд холбох, модулийн console API-г /apps/{id} дор mount хийх"
```

---

### Task 8: Console rail from the server

**Files:**
- Modify: `frontend/lib/cp.ts` (types after `Operator`; calls after `signOut`)
- Modify: `frontend/components/cp/Console.tsx` (types ~line 65-70; delete `APPS` lines 82-157; `load()` ~line 247; rail render uses `t()`)
- Modify: `frontend/tests/helpers/fixtures.ts` (add `consoleTiles()`)
- Modify: `frontend/tests/cp/console-frame.test.tsx`
- Regenerate: `frontend/lib/icons.generated.ts`

**Interfaces:**
- Produces: `cp.consoleAppMenus(): Promise<{ apps: ConsoleTile[] }>`, `cp.consoleApps(): Promise<{ apps: ListedApp[] }>`, `cp.installApp(id, reason)`, `cp.upgradeApp(id, reason)`, `cp.enableApp(id, reason)`, `cp.disableApp(id, reason)`, `cp.uninstallApp(id, reason)`; types `ConsoleTile`, `ListedApp`.

- [ ] **Step 1: Types and calls**

In `frontend/lib/cp.ts`, after the `Operator` interface add:

```ts
/** One app in the console's rail, as GET /apps/menus shapes it. */
export interface ConsoleTile {
  id: string;
  label: string;
  /** True when the labels are text to print; false when they are translation keys (the built-ins). */
  literal?: boolean;
  icon: string;
  order: number;
  sections: { id: string; label: string; items: { href: string; exact?: boolean; label: string; icon: string }[] }[];
}

/** One row of the console's App Store. */
export interface ListedApp {
  id: string;
  slug: string;
  name: string;
  description: string;
  version: string;
  builtin: boolean;
  runnable: boolean;
  installed: boolean;
  enabled: boolean;
  installed_version?: string;
}
```

After `signOut:` in the `cp` object add:

```ts
  // The console's own App Store. The rail is drawn from `consoleAppMenus`;
  // the store screen reads `consoleApps` and writes with a reason.
  consoleAppMenus: () => request<{ apps: ConsoleTile[] }>("/apps/menus"),
  consoleApps: () => request<{ apps: ListedApp[] }>("/apps"),
  installApp: (id: string, reason: string) =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}/install`, { method: "POST", body: JSON.stringify({ reason }) }),
  upgradeApp: (id: string, reason: string) =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}/upgrade`, { method: "POST", body: JSON.stringify({ reason }) }),
  enableApp: (id: string, reason: string) =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}/enable`, { method: "POST", body: JSON.stringify({ reason }) }),
  disableApp: (id: string, reason: string) =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}/disable`, { method: "POST", body: JSON.stringify({ reason }) }),
  uninstallApp: (id: string, reason: string) =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}`, { method: "DELETE", body: JSON.stringify({ reason }) }),
```

- [ ] **Step 2: The fixture and the failing tests**

In `frontend/tests/helpers/fixtures.ts` add (import `ConsoleTile` from `@/lib/cp`):

```ts
/** The four built-in tiles, as GET /apps/menus returns them. */
export function consoleTiles(): ConsoleTile[] {
  return [
    { id: "nexus.console.profile", label: "cp.app.profile", icon: "circle-user", order: 0, sections: [
      { id: "cp.group.account", label: "cp.group.account", items: [{ href: "/cp/profile", label: "cp.section.profile", icon: "circle-user" }] },
    ] },
    { id: "nexus.console.platform", label: "cp.app.platform", icon: "layout-grid", order: 10, sections: [
      { id: "cp.group.watch", label: "cp.group.watch", items: [{ href: "/cp", exact: true, label: "cp.section.health", icon: "activity" }] },
      { id: "cp.group.platform", label: "cp.group.platform", items: [
        { href: "/cp/config", label: "cp.section.config", icon: "sliders-horizontal" },
        { href: "/cp/apps", label: "cp.section.store", icon: "store" },
      ] },
      { id: "cp.group.investigation", label: "cp.group.investigation", items: [{ href: "/cp/audit", label: "cp.section.audit", icon: "scroll-text" }] },
    ] },
    { id: "nexus.console.ops", label: "cp.app.ops", icon: "server-cog", order: 30, sections: [
      { id: "cp.group.monitor", label: "cp.group.monitor", items: [{ href: "/cp/ops/alerts", label: "cp.section.alerts", icon: "bell-ring" }] },
      { id: "cp.group.backup", label: "cp.group.backup", items: [{ href: "/cp/ops/backups", label: "cp.section.backups", icon: "database-backup" }] },
    ] },
  ];
}
```

In `frontend/tests/cp/console-frame.test.tsx`:
- change the hoisted mock to `const api = vi.hoisted(() => ({ me: vi.fn(), signIn: vi.fn(), signOut: vi.fn(), eidAvailable: vi.fn(async () => ({ enabled: false })), consoleAppMenus: vi.fn() }));`
- import `consoleTiles` from `../helpers/fixtures` and, in the `frame()` helper (or a `beforeEach`), set `api.consoleAppMenus.mockResolvedValue({ apps: consoleTiles() });`
- in "the rail lights the app the route belongs to" replace `"cp.view.title"` with `"cp.app.platform"`.
- append two tests:

```ts
test("a catalogue app's tile prints its own words and its icon by name", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.consoleAppMenus.mockResolvedValue({ apps: [...consoleTiles(), {
    id: "mn.gerege.ca", label: "Gerege CA", literal: true, icon: "fingerprint", order: 100,
    sections: [{ id: "mn.gerege.ca.home", label: "Тойм", items: [{ href: "/cp/apps/ca", label: "Самбар", icon: "gauge" }] }],
  }] });

  frame("/cp/apps/ca");
  await screen.findByText("дэлгэцийн агуулга");

  expect(screen.getByRole("link", { name: "Gerege CA" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Самбар" })).toBeTruthy();
});

test("when the apps cannot be read the console still opens on the profile and the platform", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.consoleAppMenus.mockRejectedValue(new Error("down"));

  frame();
  await screen.findByText("дэлгэцийн агуулга");

  expect(screen.getByRole("link", { name: "cp.app.profile" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "cp.app.platform" })).toBeTruthy();
});
```

Run: `cd frontend && npx vitest run tests/cp/console-frame.test.tsx`
Expected: FAIL (tiles still from the hard-coded array; `cp.app.platform` not found).

- [ ] **Step 3: Draw the rail from the server**

In `frontend/components/cp/Console.tsx`:

1. Add `import { MenuIcon } from "@/lib/icons";` and `import { cp, Unauthorized, type ConsoleTile, type Operator } from "@/lib/cp";` (extend the existing import).
2. Change the types:

```ts
export interface ConsoleDestination { href: string; label: string; icon: React.ReactNode; exact?: boolean }
export interface ConsoleSection { id: string; label?: string; items: ConsoleDestination[] }
export interface ConsoleApp { id: string; label: string; literal?: boolean; icon: React.ReactNode; sections: ConsoleSection[] }
```

3. Delete the whole `const APPS: ConsoleApp[] = [ … ];` block and replace it with:

```ts
// The rail is drawn from GET /apps/menus: the console's built-in apps and
// whatever the store has installed. These two are what the console shows when
// that call fails — enough to sign out, change a password and reach the
// platform's front page — so an API that is half up does not hide the door.
const FALLBACK: ConsoleTile[] = [
  { id: "nexus.console.profile", label: "cp.app.profile", icon: "circle-user", order: 0, sections: [
    { id: "cp.group.account", label: "cp.group.account", items: [{ href: "/cp/profile", label: "cp.section.profile", icon: "circle-user" }] },
  ] },
  { id: "nexus.console.platform", label: "cp.app.platform", icon: "layout-grid", order: 10, sections: [
    { id: "cp.group.watch", label: "cp.group.watch", items: [{ href: "/cp", exact: true, label: "cp.section.health", icon: "activity" }] },
    { id: "cp.group.investigation", label: "cp.group.investigation", items: [{ href: "/cp/operators", label: "cp.section.operators", icon: "shield-check" }] },
  ] },
];

function toApp(tile: ConsoleTile): ConsoleApp {
  return {
    id: tile.id,
    label: tile.label,
    literal: tile.literal,
    icon: <MenuIcon name={tile.icon} />,
    sections: tile.sections.map((section) => ({
      id: section.id,
      label: section.label,
      items: section.items.map((item) => ({ href: item.href, exact: item.exact, label: item.label, icon: <MenuIcon name={item.icon} /> })),
    })),
  };
}
```

4. In the `Console` component signature make `apps` optional with no default (`apps?: ConsoleApp[]`), add state `const [served, setServed] = useState<ConsoleApp[]>([]);`, and compute `const rail = apps ?? served;` — then replace every use of `apps` below (`appFor(pathname, apps)`, the search `apps.flatMap`, the rail `apps.map`) with `rail`.

5. In `load()`, when there is no `apps` prop and no `session`, read the menus with the operator:

```ts
  const load = useCallback(async () => {
    try {
      if (session) {
        setOperator(await session.me());
      } else {
        const [me, menus] = await Promise.all([
          cp.me(),
          apps ? Promise.resolve(null) : cp.consoleAppMenus().catch((error: unknown) => {
            console.error("control plane: could not read the console's apps", error);
            return null;
          }),
        ]);
        setOperator(me.operator);
        if (!apps) setServed((menus?.apps ?? FALLBACK).map(toApp));
      }
    } catch (error) {
      if (!(error instanceof Unauthorized)) {
        console.error("control plane: could not read the session", error);
      }
      setOperator(null);
    } finally {
      setLoading(false);
    }
  }, [session, apps]);
```

Also call the same menus read after a successful sign-in: where `<Form onSignedIn={setOperator} />` is rendered, pass `onSignedIn={(who) => { setOperator(who); void load(); }}` (load re-reads `me` too; that is one extra call at sign-in and keeps the code in one place).

6. Labels: add a helper inside the component `const text = (entry: ConsoleApp, key: string) => (entry.literal ? key : t(key as Parameters<typeof t>[0]));` and use it: rail tile `title={text(entry, entry.label)}` / `aria-label`, group title `text(app, section.label ?? section.id)`, `ConsoleLink label={text(app, item.label)}`, search results `text(entry, item.label)`. Guard `rail.length === 0` where `appFor` is called: `const app = rail.length ? appFor(pathname, rail) : undefined;` and render the panel/rail only when `app` is defined (the loading screen already covers the first render).

- [ ] **Step 4: Regenerate the icon map and run the tests**

Run:
```bash
cd frontend && npm run icons:generate && npx tsc --noEmit -p . && npx eslint components/cp/Console.tsx lib/cp.ts && npx vitest run tests/cp
```
Expected: `icons.generated.ts` gains the console's icons (activity, layout-grid, …, circle-user, store); tsc clean; eslint no errors; console-frame tests PASS (the developer site's `DeveloperConsole` keeps passing `apps`, unchanged).

- [ ] **Step 5: Commit**

```bash
git add frontend/lib/cp.ts frontend/components/cp/Console.tsx frontend/lib/icons.generated.ts frontend/tests/helpers/fixtures.ts frontend/tests/cp/console-frame.test.tsx
git commit -m "консол: rail-аа /apps/menus-ээс зурна, хатуу tile үлдсэнгүй"
```

---

### Task 9: The App Store screen

**Files:**
- Create: `frontend/app/cp/apps/page.tsx`
- Modify: `frontend/lib/i18n/addons/cp.ts`
- Test: `frontend/tests/cp/apps-store.test.tsx`

- [ ] **Step 1: i18n keys**

Add to `frontend/lib/i18n/addons/cp.ts` (near the other `cp.app.*` keys), skipping any that already exist:

```ts
  "cp.app.profile": { mn: "Профайл", en: "Profile" },
  "cp.app.platform": { mn: "Платформ", en: "Platform" },
  "cp.group.account": { mn: "Данс", en: "Account" },
  "cp.section.profile": { mn: "Миний данс", en: "My account" },
  "cp.section.store": { mn: "App Store", en: "App Store" },
  "cp.apps.title": { mn: "App Store", en: "App Store" },
  "cp.apps.hint": {
    mn: "Консол апп-уудаас бүрдэнэ: цөмийнх үргэлж байна, каталогийнхыг эндээс суулгана.",
    en: "The console is made of apps: the core's are always here, the catalogue's are installed from this screen.",
  },
  "cp.apps.builtin": { mn: "цөмийнх", en: "built in" },
  "cp.apps.catalog": { mn: "каталог", en: "catalogue" },
  "cp.apps.not_runnable": { mn: "Энэ түгээлтэд компайлд ороогүй", en: "Not compiled into this deployment" },
  "cp.apps.installed": { mn: "Суусан", en: "Installed" },
  "cp.apps.disabled": { mn: "Унтраасан", en: "Disabled" },
  "cp.apps.available": { mn: "Суулгаагүй", en: "Not installed" },
  "cp.apps.install_detail": { mn: "Апп консолын rail-д tile болж орно.", en: "The app appears as a tile in the console's rail." },
  "cp.apps.uninstall_detail": { mn: "Tile арилна; модуль компайлд хэвээр.", en: "The tile goes; the module stays compiled in." },
  "cp.action.install": { mn: "Суулгах", en: "Install" },
  "cp.action.upgrade": { mn: "Шинэчлэх", en: "Upgrade" },
  "cp.action.uninstall": { mn: "Устгах", en: "Uninstall" },
  "cp.field.source": { mn: "Эх сурвалж", en: "Source" },
  "cp.field.version": { mn: "Хувилбар", en: "Version" },
```

Check first with `grep -n '"cp.action.enable"\|"cp.action.disable"\|"cp.field.version"\|"cp.field.status"' frontend/lib/i18n/addons/cp.ts`; reuse `cp.action.enable`/`cp.action.disable`/`cp.field.status` if present, otherwise add:

```ts
  "cp.action.enable": { mn: "Асаах", en: "Enable" },
  "cp.action.disable": { mn: "Унтраах", en: "Disable" },
```

- [ ] **Step 2: The failing test**

Create `frontend/tests/cp/apps-store.test.tsx`:

```tsx
// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { signedInAs } from "../helpers/console";

const api = vi.hoisted(() => ({
  consoleApps: vi.fn(),
  installApp: vi.fn(),
  uninstallApp: vi.fn(),
  stepUp: vi.fn(),
}));

vi.mock("@/lib/i18n", () => import("../helpers/i18n"));
vi.mock("@/components/cp/Console", () => import("../helpers/console"));
vi.mock("@/lib/cp", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cp")>()),
  cp: api,
}));

import AppStore from "@/app/cp/apps/page";

const ROWS = [
  { id: "nexus.console.platform", slug: "platform", name: "cp.app.platform", description: "", version: "", builtin: true, runnable: true, installed: true, enabled: true },
  { id: "mn.gerege.ca", slug: "ca", name: "Gerege CA", description: "The CA's console", version: "1.4.0", builtin: false, runnable: true, installed: false, enabled: false },
  { id: "mn.example.elsewhere", slug: "elsewhere", name: "Elsewhere", description: "", version: "2.0.0", builtin: false, runnable: false, installed: false, enabled: false },
];

test("built-ins have no buttons, a runnable catalogue app can be installed, one the binary lacks cannot", async () => {
  signedInAs({ role: "superadmin" });
  api.consoleApps.mockResolvedValue({ apps: ROWS });
  api.installApp.mockResolvedValue({ status: "saved" });
  const person = userEvent.setup();

  render(<AppStore />);
  const ca = (await screen.findByText("Gerege CA")).closest("tr")!;
  const platform = screen.getByText("cp.app.platform").closest("tr")!;
  const elsewhere = screen.getByText("Elsewhere").closest("tr")!;

  expect(platform.querySelector("button")).toBeNull();
  expect(elsewhere.querySelector("button")).toBeNull();
  expect(elsewhere.textContent).toContain("cp.apps.not_runnable");

  await person.click(ca.querySelector("button")!);
  await person.type(screen.getByRole("textbox", { name: "cp.field.reason" }), "the CA's screens belong here");
  await person.click(screen.getByRole("button", { name: "cp.action.confirm" }));
  expect(api.installApp).toHaveBeenCalledWith("mn.gerege.ca", "the CA's screens belong here");
});
```

Before running, check the reason field's accessible name and the confirm button's label in `frontend/components/cp/Action.tsx` (`grep -n "cp.field.reason\|cp.action.confirm\|aria-label\|<label" frontend/components/cp/Action.tsx`) and use exactly those keys in the test.

Run: `cd frontend && npx vitest run tests/cp/apps-store.test.tsx`
Expected: FAIL — page module not found.

- [ ] **Step 3: The page**

Create `frontend/app/cp/apps/page.tsx`:

```tsx
"use client";

/**
 * The console's App Store.
 *
 * The console is made of apps: the four the core ships (always here, never
 * installed) and whatever the catalogue offers on the operator surface. A
 * catalogue app can be installed only when this deployment's binary carries
 * it — the store shows the others too, with the reason they cannot be
 * pressed, because "why is that app not here" is the question this screen
 * exists to answer.
 */

import React, { useCallback, useEffect, useState } from "react";
import { Store } from "lucide-react";

import { useAction } from "@/components/cp/Action";
import { Badge, Card, Table } from "@/components/cp/ui";
import { cp, type ListedApp } from "@/lib/cp";
import { useI18n } from "@/lib/i18n";

export default function AppStore() {
  const { t } = useI18n();
  const action = useAction();
  const [apps, setApps] = useState<ListedApp[]>([]);
  const [failure, setFailure] = useState("");

  const load = useCallback(async () => {
    try {
      setApps((await cp.consoleApps()).apps);
      setFailure("");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const button = "rounded-lg border border-input px-3 py-1.5 text-sm text-foreground hover:bg-surface-hover";

  function buttons(app: ListedApp): React.ReactNode {
    if (app.builtin) return null;
    if (!app.runnable) return <span className="text-xs text-muted">{t("cp.apps.not_runnable")}</span>;
    const run = (title: string, detail: string, perform: (reason: string) => Promise<unknown>, danger = false) =>
      action.run({ title: `${title}: ${app.name}`, detail, perform, onDone: load, danger });
    if (!app.installed) {
      return (
        <button type="button" className={button} onClick={() => run(t("cp.action.install"), t("cp.apps.install_detail"), (reason) => cp.installApp(app.id, reason))}>
          {t("cp.action.install")}
        </button>
      );
    }
    return (
      <span className="flex flex-wrap gap-2">
        {app.installed_version !== app.version && (
          <button type="button" className={button} onClick={() => run(t("cp.action.upgrade"), `${app.installed_version} → ${app.version}`, (reason) => cp.upgradeApp(app.id, reason))}>
            {t("cp.action.upgrade")}
          </button>
        )}
        {app.enabled ? (
          <button type="button" className={button} onClick={() => run(t("cp.action.disable"), "", (reason) => cp.disableApp(app.id, reason))}>
            {t("cp.action.disable")}
          </button>
        ) : (
          <button type="button" className={button} onClick={() => run(t("cp.action.enable"), "", (reason) => cp.enableApp(app.id, reason))}>
            {t("cp.action.enable")}
          </button>
        )}
        <button type="button" className={button} onClick={() => run(t("cp.action.uninstall"), t("cp.apps.uninstall_detail"), (reason) => cp.uninstallApp(app.id, reason), true)}>
          {t("cp.action.uninstall")}
        </button>
      </span>
    );
  }

  function state(app: ListedApp): React.ReactNode {
    if (app.builtin || app.enabled) return <Badge tone="ok">{t("cp.apps.installed")}</Badge>;
    if (app.installed) return <Badge tone="warn">{t("cp.apps.disabled")}</Badge>;
    return <Badge>{t("cp.apps.available")}</Badge>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
          <Store className="w-6 h-6 text-accent" />
          {t("cp.apps.title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("cp.apps.hint")}</p>
      </div>

      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-red-50 text-red-700 border border-red-200 px-3 py-2">{failure}</p>
      )}

      <Card title={t("cp.apps.title")}>
        <Table
          head={[t("cp.field.name"), t("cp.field.source"), t("cp.field.version"), t("cp.field.status"), ""]}
          rows={apps.map((app) => [
            <span key="name">
              <span className="text-foreground">{app.builtin ? t(app.name as Parameters<typeof t>[0]) : app.name}</span>
              {app.description && <span className="block text-xs text-muted">{app.description}</span>}
            </span>,
            app.builtin ? t("cp.apps.builtin") : t("cp.apps.catalog"),
            app.builtin ? "—" : app.installed ? `${app.installed_version} / ${app.version}` : app.version,
            state(app),
            buttons(app),
          ])}
        />
      </Card>
      {action.dialog}
    </div>
  );
}
```

Check `Badge`'s and `Table`'s props in `frontend/components/cp/ui.tsx` (`grep -n "export function Badge\|export function Table\|tone" frontend/components/cp/ui.tsx`) and adjust the `tone` values and `rows`/`head` prop names to what they actually accept.

- [ ] **Step 4: Run the test, lint, typecheck**

Run: `cd frontend && npx vitest run tests/cp/apps-store.test.tsx && npx tsc --noEmit -p . && npx eslint app/cp/apps/page.tsx`
Expected: PASS, clean.

- [ ] **Step 5: Commit**

```bash
git add frontend/app/cp/apps/page.tsx frontend/lib/i18n/addons/cp.ts frontend/tests/cp/apps-store.test.tsx
git commit -m "консол: App Store дэлгэц — цөмийнх ба каталогийн апп, суулгах/шинэчлэх/асаах/устгах"
```

---

### Task 10: The Profile app

**Files:**
- Create: `frontend/app/cp/profile/page.tsx`
- Modify: `frontend/app/cp/operators/page.tsx` (remove `changing`, `linking`, `eidLinked` state ~line 36-39; the two header buttons ~line 66-92; the `{changing && …}` / `{linking && …}` mounts ~line 183-184; the `LinkEIDDialog` and `PasswordDialog` functions ~line 467-603; now-unused imports `KeyRound`, `Fingerprint`, `EIDLogin`)
- Modify: `frontend/tests/cp/operators.test.tsx` (the change-password assertions at ~line 70 and ~line 117-130)
- Modify: `frontend/lib/i18n/addons/cp.ts`
- Test: `frontend/tests/cp/profile.test.tsx`

- [ ] **Step 1: The failing test**

Create `frontend/tests/cp/profile.test.tsx`:

```tsx
// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { signedInAs } from "../helpers/console";

const api = vi.hoisted(() => ({
  changePassword: vi.fn(),
  me: vi.fn(),
  stepUp: vi.fn(),
  eidStart: vi.fn(),
  linkEID: vi.fn(),
  unlinkEID: vi.fn(),
}));

vi.mock("@/lib/i18n", () => import("../helpers/i18n"));
vi.mock("@/components/cp/Console", () => import("../helpers/console"));
vi.mock("@/lib/cp", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cp")>()),
  cp: api,
}));

import Profile from "@/app/cp/profile/page";

test("the profile shows who is signed in and changes the password from here", async () => {
  const me = signedInAs({ name: "Мөнх Оператор", email: "me@example.test", role: "operator" });
  api.changePassword.mockResolvedValue({ status: "changed" });
  const person = userEvent.setup();

  render(<Profile />);
  expect(screen.getByText(me.email)).toBeTruthy();
  expect(screen.getByText("cp.role.operator")).toBeTruthy();

  await person.click(screen.getByRole("button", { name: "cp.action.change_password" }));
  const dialog = screen.getByRole("dialog", { name: "cp.action.change_password" });
  const fields = dialog.querySelectorAll("input[type=password]");
  await person.type(fields[0], "old one");
  await person.type(fields[1], "new one that is long");
  await person.type(fields[2], "new one that is long");
  await person.click(screen.getByRole("button", { name: "base.action.save" }));
  expect(api.changePassword).toHaveBeenCalledWith("old one", "new one that is long");
});

test("an operator without an eID is offered to link one", () => {
  signedInAs({ eid_linked: false });
  render(<Profile />);
  expect(screen.getByRole("button", { name: "cp.action.link_eid" })).toBeTruthy();
});
```

Check the role label key used elsewhere (`grep -n '"cp.role\.' frontend/lib/i18n/addons/cp.ts | head -3`) and use the real key pattern in the assertion and the page.

Run: `cd frontend && npx vitest run tests/cp/profile.test.tsx`
Expected: FAIL — page not found.

- [ ] **Step 2: Move the dialogs and write the page**

Create `frontend/app/cp/profile/page.tsx`. Cut the `LinkEIDDialog` and `PasswordDialog` functions out of `frontend/app/cp/operators/page.tsx` verbatim (they are self-contained: `useI18n`, `cp`, `Modal`, `EIDLogin`) and paste them at the bottom of the new file. The page itself:

```tsx
"use client";

/**
 * The operator's own account: who they are to this console, and the two
 * things only they can change — the password, and whether their eID opens the
 * console. These used to be buttons on the operators roster, where they sat
 * beside actions taken on other people; a person's own settings are their own
 * screen, and the first app in the rail.
 */

import React, { useState } from "react";
import { CircleUser, Fingerprint, KeyRound } from "lucide-react";

import { useAction } from "@/components/cp/Action";
import { useConsole } from "@/components/cp/Console";
import { Card } from "@/components/cp/ui";
import EIDLogin from "@/components/EIDLogin";
import { Modal } from "@/components/ui";
import { cp } from "@/lib/cp";
import { useI18n } from "@/lib/i18n";

export default function Profile() {
  const { t } = useI18n();
  const { operator: me } = useConsole();
  const action = useAction();
  const [changing, setChanging] = useState(false);
  const [linking, setLinking] = useState(false);
  const [eidLinked, setEIDLinked] = useState(me.eid_linked ?? false);

  const button = "inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm text-foreground hover:bg-surface-hover";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
          <CircleUser className="w-6 h-6 text-accent" />
          {t("cp.section.profile")}
        </h1>
      </div>

      <Card title={t("cp.section.profile")}>
        <dl className="grid gap-3 sm:grid-cols-3 text-sm">
          <div><dt className="text-muted">{t("cp.field.name")}</dt><dd className="text-foreground">{me.name}</dd></div>
          <div><dt className="text-muted">{t("cp.field.email")}</dt><dd className="text-foreground">{me.email}</dd></div>
          <div><dt className="text-muted">{t("cp.field.role")}</dt><dd className="text-foreground">{t(`cp.role.${me.role}` as Parameters<typeof t>[0])}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => setChanging(true)}>
            <KeyRound className="w-4 h-4" /> {t("cp.action.change_password")}
          </button>
          <button
            type="button"
            className={button}
            onClick={() => eidLinked
              ? action.run({
                  title: t("cp.action.unlink_eid"),
                  detail: t("cp.eid.unlink_detail"),
                  danger: true,
                  perform: (reason) => cp.unlinkEID(reason),
                  onDone: () => setEIDLinked(false),
                })
              : setLinking(true)}
          >
            <Fingerprint className="w-4 h-4" /> {t(eidLinked ? "cp.action.unlink_eid" : "cp.action.link_eid")}
          </button>
        </div>
      </Card>

      {changing && <PasswordDialog onClose={() => setChanging(false)} />}
      {linking && <LinkEIDDialog onClose={() => setLinking(false)} onLinked={() => setEIDLinked(true)} />}
      {action.dialog}
    </div>
  );
}

// … LinkEIDDialog and PasswordDialog, moved verbatim from app/cp/operators/page.tsx …
```

If the role label keys do not exist yet, add `"cp.role.superadmin"`, `"cp.role.operator"`, `"cp.role.support"`, `"cp.role.auditor"` to `cp.ts` with the Mongolian/English role names already used on the operators roster (look at how that page prints `a.role`).

- [ ] **Step 3: Strip the operators page**

In `frontend/app/cp/operators/page.tsx` remove: the `changing`, `linking`, `eidLinked` state; the two header buttons (change password, link/unlink eID); the `{changing && …}` and `{linking && …}` lines; the two dialog functions; the `EIDLogin` import; `KeyRound` and `Fingerprint` from the lucide import if unused. Keep `useAction` if the page still uses it elsewhere (it does, for the roster's actions).

In `frontend/tests/cp/operators.test.tsx` delete the assertion at ~line 70 (`cp.action.change_password` button present) and the whole test that opens the password dialog (~lines 110-135) — that behaviour now lives in `profile.test.tsx`.

- [ ] **Step 4: Run tests, lint, typecheck**

Run: `cd frontend && npx vitest run tests/cp && npx tsc --noEmit -p . && npx eslint app/cp/profile/page.tsx app/cp/operators/page.tsx`
Expected: PASS; no errors (the pre-existing `<img>` warnings elsewhere are fine).

- [ ] **Step 5: Commit**

```bash
git add frontend/app/cp/profile/page.tsx frontend/app/cp/operators/page.tsx frontend/tests/cp/profile.test.tsx frontend/tests/cp/operators.test.tsx frontend/lib/i18n/addons/cp.ts
git commit -m "консол: Профайл апп — данс, нууц үг, eID нэг дэлгэцэд; Операторууд хуудаснаас нүүв"
```

---

### Task 11: Docs, changelog, full verification

**Files:**
- Modify: `docs/MODULES.md` (new section after "Модуль юу зарлах вэ")
- Modify: `CHANGELOG.md` (`## [Unreleased]`)

- [ ] **Step 1: Document ConsoleApp for module authors**

Add to `docs/MODULES.md` after the "## Эрхийг платформд даалгах" section:

```markdown
## Операторын консолд дэлгэцтэй байх

```go
type ConsoleApp interface {
    ConsoleMenus() []MenuDefinition
    RegisterConsoleRoutes(r chi.Router, gate func(http.Handler) http.Handler)
    ConsoleCapability() string
}
```

Сонголтот. Хэрэгжүүлсэн модуль операторын консолын App Store-д гарч, оператор
суулгамагц rail-д tile болно; API нь `/api/platform/v1/apps/{id}` дор,
`gate`-ээр (нэвтэрсэн оператор, апп суусан-идэвхтэй, `ConsoleCapability`)
хүрээлэгдэнэ. Manifest-д `"surfaces": ["operator"]` (эсвэл хоёулаа) зарлана;
гадаад (`external`) апп консолд орохгүй.

`ConsoleMenus`: `Path`-гүй тодорхойлолт нь бүлэг, `ParentID`-тэй нь тухайн
бүлгийн зүйл. `Path` нь `/cp/apps/<slug>/…` — хуудсууд нь түгээлтийн
`frontend/app/cp/apps/<slug>/` дор компайлд орно. Icon нь `lib/icons`-ийн нэр.

Консолын бичих зам бүр аудит мөр үлдээх ёстой (`nexus.Audit`); үлдээхгүй бол
платформ 500 хариулна — энэ нь санаатай.
```

- [ ] **Step 2: Changelog**

Under `## [Unreleased]` in `CHANGELOG.md` add, above the existing entries:

```markdown
### Added — операторын консол апп-уудаас бүрдэнэ

Нэг store, хоёр гадаргуу. Manifest `surfaces: ["operator"]` зарласан модуль
(`nexus.ConsoleApp`) консолын App Store-оос (`/cp/apps`) платформд суугаад
rail-д tile болно (`operator.console_apps`, миграц 00108; `/api/platform/v1/apps*`).
Цөмийн дэлгэцүүд built-in апп болов: Профайл (шинэ — данс, нууц үг, eID),
Платформ, Байгууллагууд, Ops. `Console.tsx`-д хатуу tile үлдсэнгүй.
```

- [ ] **Step 3: Full verification**

Run:
```bash
cd backend && gofmt -l . ; go vet ./... && go test ./... -count=1 2>&1 | grep -v "no test files" | grep -v "^ok" ; echo BACKEND-DONE
cd ../frontend && npm run icons:generate -- --check && npx tsc --noEmit -p . && npx eslint . 2>&1 | grep -c " error " ; npx vitest run 2>&1 | grep -E "Tests |Test Files"
```
Expected: no FAIL lines; icon map up to date; tsc clean; 0 eslint errors; all vitest files pass.

- [ ] **Step 4: Commit**

```bash
git add docs/MODULES.md CHANGELOG.md
git commit -m "docs: ConsoleApp — модуль операторын консолд дэлгэцтэй байх; changelog"
```

---

## Self-review notes

- Spec §1 → Task 1, 2. §2 (table, screen, routes, built-ins, gate, mount, ConsoleDeps) → Tasks 3–7. §3 (cp.ts, Console rail, fallback, store screen, profile) → Tasks 8–10. §4 is out of scope by the spec. Tests listed in the spec map to Tasks 2, 4, 5, 6, 8, 9, 10; goldens in 1 and 7. Docs → Task 11.
- Names used across tasks: `apps.Deps{DB, Catalog}`, `apps.New`, `apps.Tile/Section/Item`, `apps.Builtins`, `apps.BuiltinPrefix`, `apps.IsBuiltin`, `(*Service).List/Install/Upgrade/SetEnabled/Uninstall/Menus/enabled/Gate/Routes/MountModules`, `operator.WithSession`, `catalog.SurfaceTenant/SurfaceOperator`, `Manifest.HasSurface`, `cp.consoleAppMenus/consoleApps/installApp/upgradeApp/enableApp/disableApp/uninstallApp`, `ConsoleTile`, `ListedApp` — consistent above.
- Known checks the implementer must do in place (named explicitly in the steps): `Badge`/`Table` prop names in `components/cp/ui.tsx`, the reason field / confirm button labels in `components/cp/Action.tsx`, existing `cp.action.enable/disable`, `cp.field.version`, `cp.role.*` keys.
