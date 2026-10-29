# Three Surfaces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Checkbox steps.

**Goal:** Console, organization and personal each have their own App Store; apps declare surfaces `console`/`workspace`/`person`; a multi-surface app's menu is decided by RBAC. Personal apps install per user.

**Spec:** `docs/superpowers/specs/2026-09-08-three-surfaces-design.md`

## Global Constraints
- Operator plane never imports `internal/workspace`; VARCHAR columns; every console/tenant write leaves an audit row; goldens regenerated deliberately; icons named in Go exist in the lucide export; i18n keys mn+en; new tables named in `ownership_test.go`/`schema_split_test.go`.
- Backward compat: empty `surfaces` = `["workspace"]`; `operator`/`tenant` accepted as aliases for `console`/`workspace`; the signed catalogue stays byte-reproducible (omitempty).
- Commit trailer: `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>` / `Claude-Session: https://claude.ai/code/session_018g215kepQ6Mkw8dBd3TmTY`.
- Local DB env: `DATABASE_URL`/`AUTH_TEST_DATABASE_URL`/`CONTROLPLANE_TEST_DATABASE_URL`/`TEST_DATABASE_URL` = `postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable`.

### Task 1: Manifest surfaces (pkg/catalog)
`backend/pkg/catalog/manifest.go`: add `SurfaceConsole="console"`, `SurfaceWorkspace="workspace"`, `SurfacePerson="person"` (keep `SurfaceOperator`/`SurfaceTenant` as the alias values `"operator"`/`"tenant"`). Add `func normalizeSurface(s string) string` (operator→console, tenant→workspace, else s). `HasSurface(surface)`: empty Surfaces → the requested surface == workspace; else any normalized entry equals the normalized requested. `ValidateManifest`: each surface must normalize to console/workspace/person else error; external app with (normalized) console surface is refused. Tests in `contract_test.go`: alias operator/tenant, person surface accepted, external+console refused, empty=workspace, unknown refused. `go test ./pkg/catalog ./internal/kernel/appcatalog -count=1`.

### Task 2: Store surface filters (both planes)
- Operator `backend/internal/operator/apps/store.go` `offered()`: change `SurfaceOperator` → `SurfaceConsole` (behaviour identical via alias). Its tests stay green.
- Workspace `backend/internal/workspace/appinstall/store_handlers.go` `HandleListStoreApps` (and `HandleGetStoreApp` if it needs it): filter `h.installer.GetCatalog()` to `Manifest.HasSurface(catalog.SurfaceWorkspace)`. Add/adjust a test that a `person`-only app is absent from the org store and a `workspace` app present. Golden route unaffected.

### Task 3: person_app_installations migration + PersonStore backend
- Migration `backend/db/migrations/00112_a_person_installs_apps_for_themselves.sql` (goose; Mongolian comment): `CREATE TABLE workspace.person_app_installations (user_id UUID NOT NULL, app_id VARCHAR(128) NOT NULL, installed_version VARCHAR(32) NOT NULL, enabled BOOLEAN NOT NULL DEFAULT TRUE, installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (user_id, app_id));` `ALTER TABLE … ENABLE ROW LEVEL SECURITY;` policy `person_isolation TO gerege_nexus_tenant USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid) WITH CHECK (same)`; `GRANT SELECT,INSERT,UPDATE,DELETE ON workspace.person_app_installations TO gerege_nexus_tenant`. Down drops it. Name it in `ownership_test.go` (workspace plane) and confirm `schema_split_test.go` counts (regenerate the expected number). Apply `go run ./cmd/migrate up`.
- `backend/internal/workspace/appinstall`: `PersonInstaller` (or methods on the existing installer using the person-scoped pool): `ListForPerson(ctx, userID) []Listed` (catalog person-surface apps + rows), `InstallForPerson/Upgrade/SetEnabled/UninstallForPerson`, `GetEnabledAppIDsForPerson(ctx, userID) []string`, each writing an audit event (`audit.Record` with the person's userID, tenant NULL) and returning sentinels for not-runnable/not-in-catalog like the operator store. Handlers `HandleListPersonApps`/install/upgrade/enable/disable/uninstall/history under `/api/v1/person/apps*`, registered in `service.go` in the authenticated tenant group (every signed-in user; no RequireAdmin — it's the caller's own). Golden route regenerated. DB test: install→listed installed, RLS hides another user's row, uninstall round-trip, audit row written.

### Task 4: personal menu carries person-surface apps; gate profile vs org by workspace kind
**Bug to fix here too:** `GetTenantMenus` currently appends BOTH the built-in profile («me») app and the organisation («Байгууллага») app unconditionally, so an organisation workspace shows the personal «me» app duplicated beside the org app. Gate them by workspace kind: a personal/home caller (tenantID == "") gets ONLY the profile app (+ its person-surface store apps); an organisation caller (tenantID != "") gets ONLY the organisation app (+ workspace apps). Confirm `HandleMenus` passes tenantID == "" for home users (it reads `claims.WorkspaceID`).
`backend/internal/workspace/menu`: `InstalledAppStore` gains `GetEnabledAppIDsForPerson(ctx, userID) ([]string, error)`; `GetTenantMenus` gets the caller's userID (thread it from the handler — check `HandleMenus` in `appinstall/store_handlers.go` for how tenant/user is obtained). For a personal/home caller (no tenant), after the built-in profile app, append the menu groups of each installed+enabled person-surface app whose `AccessPolicy.MenuPermission` the caller holds (RBAC — reuse `appReadPermission`). Organization callers keep the current workspace-app menus. Test in `menu` package: a home user with an installed person app sees its menu; without the permission, hidden.

### Task 5: personal store frontend
- `frontend/lib/api/client.ts`: `personApps()`, `installPersonApp/upgrade/enable/disable/uninstallPersonApp(slug/id, …)`, `personAppHistory(id)`, types.
- `frontend/app/me/apps/page.tsx`: the store, built on `frontend/components/store/*` (AppCard, StoreToolbar) like `/apps` and `/cp/apps`; actions via the tenant UI kit; history dialog. Empty/loading/failure states.
- Profile app menu (`menu.go` profile_store_link) already points `/apps`; for a personal user point the store link at `/me/apps` (adjust in menu.go: the profile app's store link Path `/me/apps`). Update the `/me` dashboard's App Store quick link to `/me/apps`.
- i18n `person_apps.*` (or reuse `app_store.*`/`cp.apps.*`), mn+en. Tests: `/me/apps` renders cards, install goes through the reason/confirm path, builtin/none as applicable; `npm run icons:generate -- --check`, tsc, eslint, vitest.

### Task 6: docs, changelog, verification
- `docs/MODULES.md`: the three surfaces and the three stores; how a multi-surface app is RBAC-gated per shell. `CHANGELOG.md` entry (Mongolian). Full `go test ./...`, frontend icons/tsc/eslint/vitest. e2e stub `/api/v1/person/apps*` if the shell calls it.
