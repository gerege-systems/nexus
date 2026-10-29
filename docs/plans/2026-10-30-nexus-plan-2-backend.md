# Nexus Plan 2 — Backend restructure

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `backend/internal` has the target layout of the design — `server`, `platform`, `workspace`, `console`, `testutil` — with one composition root, one place per concept and one test database variable, and every API route, middleware chain, SDK symbol and migration exactly as before.

**Architecture:** Moves first, each one a `git mv` plus a scripted import rewrite, guarded by the import-rule tests in `internal/planes_test.go` and `internal/workspace_layers_test.go` (each task changes the rule first and watches it fail), the three golden files and `scripts/parity.sh`. Package paths printed in `route_chains.txt` change with the moves; parity.sh learns each rename so a path change never hides a behaviour change.

**Tech Stack:** Go 1.26, chi, pgx, goose; GitHub Actions.

**Spec:** `docs/plans/2026-10-29-nexus-new-repo-design.md` — «Зорилтот бүтэц», «Backend — юу өөрчлөгдөх вэ».

## Global Constraints

- Behaviour is identical: `pkg/nexus/testdata/api.txt` and `pkg/host/testdata/routes.txt` (later `internal/server/testdata/routes.txt`) do not change by a single line; `route_chains.txt` changes only by the package-path renames this plan lists.
- `pkg/host` keeps its public surface: `host.Run(Options) error`, `host.Options` with the same fields; `pkg/host/hosttest` unchanged. Distributions compile without edits apart from the module path they already need for plan 7.
- No schema change, no migration edit; database role names (`gerege_nexus_operator`, `gerege_nexus_tenant`) stay. `cmd/*` binary names stay (deploy calls them).
- Code and comments English. Stage files by name, never `git add -A`.
- Work on branch `refactor/backend-structure` in `gerege-systems/nexus`, one PR, merged when CI is green. No version bump or tag (first release is 1.83.0, plan 7); one `changelog.d/` entry.
- Nothing acts on production (`NEXUS_LIVE` unset).

## Review Focus

1. `-X …/internal/kernel/config.PlatformVersion` in `deploy/Dockerfile` (and any workflow `-ldflags`) left at the old path → the build still succeeds and `/health` silently reports the default version. Task 2 greps for it and runs the built binary's version.
2. A string path to a moved directory outside Go imports (`ci.yml` `go test ./internal/kernel/...` lines, the shell import check at `ci.yml:156`, `release.yml` version grep, `go:embed` siblings, docs) → the CI step tests nothing and passes. Each task greps the old path across the tree and must print nothing outside `docs/plans/` and `CHANGELOG.md`.
3. A DB test that used to skip without its own variable now silently skips in CI because it reads `TEST_DATABASE_URL` through `testutil` → with `TEST_DATABASE_REQUIRED=1` an unset or unreachable database fails the test (Task 7 test).
4. An import alias added to keep call sites unchanged hides that two packages now share a name (`catalog` in `platform/catalog` and `pkg/catalog`) → `go vet` passes and the file reads wrong; Task 2 fixes the alias names.
5. A distribution's `host.Options{…}` literal stops compiling because `Options` became an alias of an internal type with a changed field → the canary in `backend/testdata/canary` builds against the branch (Task 5).

---

### Task 1: Remove the `internal/apps` stub

`internal/apps` returns empty values (`Bootstrap` → `Runtime{}`, `ModuleIDs` → nil, `Migrations` → empty map) and its tests classify an empty table.

**Files:**
- Delete: `backend/internal/apps/` (all five files)
- Modify: `backend/pkg/migrate/migrate.go:191` (drop the `apps.Migrations()` loop), `backend/internal/workspace/app/wire.go` (`backgroundApps`, `apps.Bootstrap(modulePlatform)` and what reads them), `backend/internal/workspace/app/jobs.go` (same), `backend/pkg/host` importer, `backend/internal/planes_test.go` (`append(planes, "apps")` → `planes`), `.github/workflows/ci.yml:294` comment if it names the directory

- [ ] **Step 1:** Delete and remove the callers. Keep `nexus.InstalledApps` users pointing at `nexus` directly.
- [ ] **Step 2:** `cd backend && go build ./... && go vet ./... && go test ./... > $WS/t1.log 2>&1; tail -5 $WS/t1.log` — Expected: `ok`/`no test files` only, no FAIL. With a migrated DB (`TEST_DATABASE_URL`, `AUTH_TEST_DATABASE_URL` set): `go test ./pkg/host/ ./pkg/migrate/ ./internal/workspace/app/` pass — goldens unchanged.
- [ ] **Step 3:** `git grep -n 'internal/apps' -- backend .github` prints nothing.
- [ ] **Step 4:** Commit `refactor(backend): drop the empty internal/apps stub`.

### Task 2: `internal/kernel` → `internal/platform`, one place per concept

**Moves** (`git mv`, then one `perl -pi` over `git ls-files` rewriting import paths and path strings, excluding `docs/plans/` and `CHANGELOG.md`):

| from | to | package name |
|---|---|---|
| `internal/kernel/*` | `internal/platform/*` | unchanged |
| `kernel/eid` | `platform/eid` | `eid` |
| `kernel/eidrp`, `eidsign`, `eidflow` | `platform/eid/rp`, `eid/sign`, `eid/flow` | `rp`, `sign`, `flow` |
| `kernel/gemini` | `platform/llm/gemini` | `gemini` |
| `kernel/memo` | `platform/cache/memo` | `memo` |
| `kernel/appcatalog` | `platform/catalog` | `catalog` |

Callers import the renamed packages with the old name as alias (`eidrp "…/platform/eid/rp"`, `appcatalog "…/platform/catalog"`) so call sites stay unchanged; inside `platform/catalog`, import `pkg/catalog` as `manifest` and rewrite its qualifiers (Review Focus 4).

**Files:** the moves above; `backend/internal/planes_test.go` (`"kernel"` → `"platform"`, `plannedKernelPackages` → `plannedPlatformPackages`, messages); `.github/workflows/ci.yml` (lines 156, 179, 182, 442, 526, 528, 675), `release.yml` (88, 163), `deploy/Dockerfile:32`; `scripts/parity.sh`; docs naming the paths (path text only).

- [ ] **Step 1: The rule first.** In `planes_test.go`, rename the floor to `platform` and add:

```go
func TestThePlatformFloorExists(t *testing.T) {
	if pkgs := planePackages(t, "platform"); len(pkgs) == 0 {
		t.Fatal("internal/platform is the floor every plane stands on; it has no packages")
	}
	if _, err := os.Stat("kernel"); err == nil {
		t.Fatal("internal/kernel still exists; its packages belong under internal/platform")
	}
}
```

- [ ] **Step 2:** `go test ./internal/ -run TestThePlatformFloorExists` — Expected: FAIL `internal/platform is the floor…`.
- [ ] **Step 3:** Do the moves, the rewrite, `gofmt -w` on touched files, the aliases.
- [ ] **Step 4: parity.sh renames.** Add a `renames` list applied by `normalise` to the old goldens, starting with `internal/kernel/eidrp→internal/platform/eid/rp`, `…eidsign→…eid/sign`, `…eidflow→…eid/flow`, `…gemini→…llm/gemini`, `…memo→…cache/memo`, `…appcatalog→…platform/catalog`, then `internal/kernel/→internal/platform/` (specific before general). Later tasks append to it.
- [ ] **Step 5:** Verify: `go build ./... && go vet ./... && go test ./...` (log to `$WS`, read the tail); `go test ./internal/` PASS; `git grep -nE 'internal/kernel|kernel/(eidrp|eidsign|eidflow|gemini|memo|appcatalog)' -- . ':!docs/plans' ':!CHANGELOG.md'` prints nothing; the `-X` path as the Dockerfile has it really sets the version (the linker ignores an unknown `-X` silently): `x=$(grep -oE 'github.com/[^=]*PlatformVersion' deploy/Dockerfile) && (cd backend && go build -ldflags "-X $x=9.9.9-probe" -o $WS/api ./cmd/api) && grep -c 9.9.9-probe $WS/api` → `1` or more (Review Focus 1); `scripts/parity.sh <old-checkout> e732d29f31b4` → five `identical`.
- [ ] **Step 6:** Commit `refactor(backend): internal/platform, one package per concept`.

### Task 3: `internal/operator` → `internal/console`

**Files:** `git mv backend/internal/operator backend/internal/console`; root package clause `package operator` → `package console` in its root files (`service.go`, `service_test.go`) and the qualifier at its importers (`pkg/host`); subpackages keep their names (`console/operator` stays package `operator`); `planes_test.go` (`planes` entry, `plannedOperatorPackages` → `plannedConsolePackages`, the two cross-plane tests' names and messages); `workspace_layers_test.go` if it names the plane; `ci.yml`, docs path text; parity.sh renames (`internal/operator/→internal/console/`).

- [ ] **Step 1:** In `planes_test.go`, change `planes` to `{"workspace", "console", "person"}` and rename `TestWorkspaceDoesNotImportOperator`/`TestOperatorDoesNotImportWorkspace` to `…Console…`. Add to `TestThePlatformFloorExists`'s sibling a check that `operator` does not exist (`internal/operator still exists; the console plane is internal/console`).
- [ ] **Step 2:** `go test ./internal/` — Expected: FAIL on that check.
- [ ] **Step 3:** Move, rewrite, gofmt.
- [ ] **Step 4:** Verify as Task 2 Step 5 with the grep `internal/operator` (DB role names `gerege_nexus_operator` and the `cmd/operator-bootstrap` binary are expected hits and stay — read each hit).
- [ ] **Step 5:** Commit `refactor(backend): the operator plane is internal/console`.

### Task 4: `internal/person` → `internal/workspace/person`

The spec folds the person plane into `workspace`. What the old rule protected stays as a rule: person code answers for one human across organisations and must not reach organisation-scoped workspace code, nor be reached by it.

**Files:** `git mv backend/internal/person backend/internal/workspace/person`; `planes_test.go` (`planes` → `{"workspace", "console"}`, `plannedPersonPackages` deleted — the person files live in a subpackage now, which `TestEveryRootFileHasAPlannedHome` does not track; `TestPersonDoesNotImportAnotherPlane`, `TestNoPlaneImportsPerson` replaced as below); `workspace_layers_test.go`; importers (`pkg/host`); parity.sh rename `internal/person→internal/workspace/person`.

- [ ] **Step 1:** In `workspace_layers_test.go` add, keeping the old tests' reasons as the messages:

```go
func TestPersonImportsNoOtherWorkspaceFeature(t *testing.T)   // workspace/person/... imports no internal/workspace/<x> with x != "person"
func TestNoWorkspaceFeatureImportsPerson(t *testing.T)        // no internal/workspace/<x> (x != "person") imports workspace/person
func TestConsoleDoesNotImportPerson(t *testing.T)             // assertNoImportsAcross-style check, console → workspace/person
```

and give `person` no entry in `workspaceLayerExceptions`. The feature-import test treats `person` like any feature except that the `auth` session exemption does not apply to it (the old rule: a session is a question, a port, not an import).
- [ ] **Step 2:** `go test ./internal/` — Expected: FAIL (`internal/workspace/person` has no packages yet, reported by a `len(pkgs)==0` → `t.Fatal` in the first test).
- [ ] **Step 3:** Move, rewrite, gofmt.
- [ ] **Step 4:** Verify as Task 2 Step 5 with grep `internal/person`.
- [ ] **Step 5:** Commit `refactor(backend): the person plane is internal/workspace/person`.

### Task 5: One composition root, `internal/server`

**Moves:**
- `pkg/host/{server,run,pool,seed,readiness,eid_gateway,organisation_apps}.go` and their tests (`bodylimit_test`, `eid_gateway_test`, `hardening_test`, `impersonation_routes_test`, `pool_test`, `readiness_test`, `route_policy_test`, `routes_golden_test`, `seed_test`, `timeouts_test`) and `pkg/host/testdata/` → `internal/server/` (package `server`).
- `internal/workspace/app/*` and `internal/workspace/testdata/route_chains.txt` → `internal/server/app/` (package `app`, unchanged) and `internal/server/app/testdata/`.

**What stays in `pkg/host`:** one file, `host.go`:

```go
// Package host runs a Gerege Nexus platform with a distribution's own modules.
package host

type Options = server.Options

func Run(opts Options) error { return server.Run(opts) }
```

with the `Options` type and its field docs moved verbatim to `internal/server`. `pkg/host/hosttest` unchanged.

**Files:** the moves; `planes_test.go` (`plannedWorkspacePackages`'s four test files now live in `server/app`; `plannedSplitOrRemoved` text); `workspace_layers_test.go` (`workspaceRoot` clause and its message); `ci.yml` (lines 382, 397 and every `./pkg/host/`, `./internal/workspace/app/` target); `scripts/parity.sh` golden pairs become `old-path:new-path` (`pkg/host/testdata/routes.txt:internal/server/testdata/routes.txt`, `internal/workspace/testdata/route_chains.txt:internal/server/app/testdata/route_chains.txt`, api.txt same path) and renames `internal/workspace/app→internal/server/app`, `pkg/host→internal/server` for paths inside goldens.

- [ ] **Step 1:** Add to `planes_test.go`:

```go
// Only the composition root names more than one plane.
func TestOnlyTheServerNamesMoreThanOnePlane(t *testing.T)
```

It walks every package of the module (`internal/...`, `pkg/...`, `cmd/...`), counts the distinct planes (`workspace`, `console`) among its non-test imports, and fails for any package importing both that is not under `internal/server` or `cmd/`. Message: `<pkg> imports both planes; assembling them is internal/server's job`.
- [ ] **Step 2:** `go test ./internal/ -run TestOnlyTheServerNamesMoreThanOnePlane` — Expected: FAIL naming `pkg/host`.
- [ ] **Step 3:** Move. Resolve the name clashes between `host` and `app` files only where they now share a package (they don't: `server` and `server/app` stay two packages).
- [ ] **Step 4:** Verify as Task 2 Step 5; with the DB: `go test ./internal/server/... ./pkg/host/...` PASS, `routes.txt` byte-identical to the old one (`diff <(git show main:backend/pkg/host/testdata/routes.txt) backend/internal/server/testdata/routes.txt` empty); canary: build `backend/testdata/canary` the way `downstream.yml` does → PASS (Review Focus 5); `go doc ./pkg/host` shows `Run` and `Options` only.
- [ ] **Step 5:** Commit `refactor(backend): internal/server is the one composition root`.

### Task 6: The platform floor stops reaching for the SDK

Today 9 platform packages import `pkg/nexus` or `pkg/catalog`. Move what is wiring; list what is left, each with its reason, so the list can only shrink.

**Moves:**
- `platform/security/nexus_adapter.go` (`AsRateLimiter`) → `internal/server/ratelimit.go`
- `platform/telemetry/nexus_adapter.go` → `internal/server/telemetry.go`
- `platform/modulejobs` → `internal/server/modulejobs`
- `platform/packagerunner` → `internal/server/packagerunner` (the package-runner binary's assembly; `cmd/package-runner` imports it)

**Files:** the moves and their importers; `planes_test.go`; parity.sh renames for any moved path that appears in a golden.

- [ ] **Step 1:** Add to `planes_test.go`:

```go
// What the platform floor still takes from the public SDK, and why.
// An entry may be removed; adding one is a decision a reviewer sees.
var platformSDKImports = map[string]string{
	"platform/config":    "nexus.EIDTransport / EIDClientCertFiles in the eID config, and the mock rail's request locale",
	"platform/dbguard":   "the request's workspace and user from nexus context keys, to set the session role",
	"platform/flags":     "flags are read per workspace (nexus.WorkspaceID) and swept by a nexus.JobRunner",
	"platform/httpx":     "httpx answers through nexus.JSON / nexus.Error, the one wire shape",
	"platform/telemetry": "log and error fields carry nexus.WorkspaceID",
	"platform/security":  "nexus.PageServer and catalog.IsValidSlug in the page middleware",
	"platform/catalog":   "fetches and verifies pkg/catalog manifests: the model is the SDK's, the transport is ours",
}

func TestThePlatformFloorImportsTheSDKOnlyWhereListed(t *testing.T)
```

The test fails for a platform package importing `pkg/nexus` or `pkg/catalog` that is not a key (prefix match on the package under `platform/`), and for a key that no longer imports either (so the list shrinks when the import goes).
- [ ] **Step 2:** `go test ./internal/ -run TestThePlatformFloorImportsTheSDKOnlyWhereListed` — Expected: FAIL naming `platform/modulejobs` and `platform/packagerunner`.
- [ ] **Step 3:** Move. If a listed key no longer imports the SDK after the moves (e.g. `telemetry` once the adapter left — check `logging.go`, `errortracking.go`), remove the key.
- [ ] **Step 4:** Verify as Task 2 Step 5.
- [ ] **Step 5:** Commit `refactor(backend): adapters and module wiring leave the platform floor`.

### Task 7: One test database, `internal/testutil`

**Interfaces — Produces:**
- `testutil.DSN(t testing.TB) string` — `TEST_DATABASE_URL`; empty → `t.Skip("set TEST_DATABASE_URL to a migrated test database")`, or `t.Fatal` with the same text when `TEST_DATABASE_REQUIRED=1`.
- `testutil.DB(t testing.TB) *pgxpool.Pool` — `pgxpool.New(DSN(t))`, `Ping`; a failed connect or ping skips (fatal when required); `t.Cleanup(pool.Close)`.

**Files:**
- Create: `backend/internal/testutil/db.go`, `backend/internal/testutil/db_test.go`
- Modify: every test reading `AUTH_`, `OAUTH_`, `EMAILVERIFY_`, `DOCUMENTS_`, `REPORTING_`, `AUDIT_`, `SIGNING_`, `INTEGRATION_`, `CONTROLPLANE_TEST_DATABASE_URL`, plain `TEST_DATABASE_URL` or a `DATABASE_URL` fallback (≈74 files with their own `pgxpool.New`): use `testutil.DB(t)`, or `testutil.DSN(t)` where they build their own config (`console/operator/optest`, `platform/credentials`, the dbguard tests). `API_ROLE_TEST_DATABASE_URL` stays: it signs in as a different role, not the same database.
- Modify: `ci.yml`, `release.yml` test env → `TEST_DATABASE_URL` and `TEST_DATABASE_REQUIRED: "1"` only; delete the `Fail if … were skipped` steps whose only cause of skipping was the database (keep any that guards Redis or another dependency).
- Modify: `DEVELOPMENT.md`, `Makefile` targets that set the old names.

- [ ] **Step 1: Write the failing test** `db_test.go`, with a `recorder` that embeds `testing.TB` and records `Skip`/`Fatal` calls (and stops via `runtime.Goexit` in a goroutine, as `testing` does):

```go
func TestDSNSkipsWhenUnset(t *testing.T)            // TEST_DATABASE_URL="", REQUIRED="" → skipped, not failed
func TestDSNFailsWhenRequiredAndUnset(t *testing.T) // TEST_DATABASE_URL="", REQUIRED="1" → failed, message names TEST_DATABASE_URL
func TestDSNReturnsTheURL(t *testing.T)             // TEST_DATABASE_URL="postgres://x" → "postgres://x", neither called
func TestDBFailsWhenRequiredAndUnreachable(t *testing.T) // URL to 127.0.0.1:1, REQUIRED="1" → failed
```

- [ ] **Step 2:** `go test ./internal/testutil/` — Expected: FAIL, `undefined: DSN`.
- [ ] **Step 3:** Implement `DSN`, `DB` in `db.go`.
- [ ] **Step 4:** `go test ./internal/testutil/` — Expected: PASS 4/4.
- [ ] **Step 5:** Replace the helpers. Then `git grep -nE '[A-Z]+_TEST_DATABASE_URL' -- backend .github Makefile DEVELOPMENT.md` prints only `API_ROLE_TEST_DATABASE_URL`; `git grep -n 'pgxpool.New' -- 'backend/*_test.go'` prints only files that build their own config from `testutil.DSN`.
- [ ] **Step 6:** With a migrated DB and `TEST_DATABASE_REQUIRED=1`: `go test ./... > $WS/t7.log 2>&1` — Expected: no FAIL, and `grep -c -- '--- SKIP' $WS/t7.log` no higher than the same run before Step 5 minus the tests that used to need a second variable (record both counts in the ledger).
- [ ] **Step 7:** Commit `test(backend): one TEST_DATABASE_URL through internal/testutil`.

### Task 8: PR, CI, parity

- [ ] **Step 1:** Add `changelog.d/backend-structure.md` (Mongolian, one line: backend бүтэц — `internal/{server,platform,workspace,console,testutil}`, ажиллагаа өөрчлөгдөөгүй). Push `refactor/backend-structure`; open the PR in `gerege-systems/nexus`.
- [ ] **Step 2:** CI, Security, Downstream green on the PR. A red job: read the log, fix the cause in a commit.
- [ ] **Step 3:** `scripts/parity.sh <old-checkout> e732d29f31b4` → five `identical`.
- [ ] **Step 4:** Merge; CI green on `main`; deploy shows skipped.

---

## Rulings already made (from the spec, for the executor)

- **Mock rails stay in production code.** `platform/config/mock.go`, `workspace/identity/eid/mock.go`, `workspace/identity/eidmongolia/mock.go` serve the demo deployment and local sign-in, not just tests; moving them to `testutil` would drop a working feature (anti-goal). — Cost if wrong: three files in the wrong tree.
- **Deprecated `pkg/nexus` wrappers, the `installer_permissions.go` suffix fallback, `eid_password` and `SealLegacySigningKeys` sweeps stay.** The spec removes them only after the production database and the distribution repos are checked; that check happens in plan 7, where production is touched anyway. — Cost if wrong: dead code survives one more plan.
- **User-visible Mongolian text into one place moves to plan 4** (mn/en), which introduces the English side of the same catalogue. — Cost if wrong: none; plan 4 is the next touch of every string.
- **The platform floor keeps seven listed SDK imports** (Task 6). They read request context keys and the wire shape that `pkg/nexus` defines; cutting them means `pkg/nexus` importing `platform` or redefining context keys, which risks `api.txt`. The spec's rule is met for wiring and adapters, and the remainder is a reviewed list. — Cost if wrong: a later plan inverts those seven.
- **`gemini` and `memo` become subpackages** (`llm/gemini`, `cache/memo`) rather than merged files: one place, no symbol clashes to resolve. — Cost if wrong: a later merge of two small packages.
