# Console Store v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** The console App Store looks like the organisation's store; Platform/Organisations/Ops become installable core apps; only Profile is built in; tenants get a built-in Profile app.

**Architecture:** `internal/operator/apps` gains `Core []Tile` (installable, versioned by the platform), Builtins shrinks to Profile (+ store link); migration 00109 seeds the three core apps; a per-app history endpoint reads `operator_audit`. The store UI is extracted from `frontend/app/(apps)/apps/page.tsx` into shared components under `components/store/` and reused by `app/cp/apps/page.tsx`. `internal/workspace/menu` prepends a built-in profile app for every tenant.

**Spec:** `docs/superpowers/specs/2026-09-08-console-apps-design.md` (section «Нэмэлт — 2026-09-08, хоёр дахь давалгаа»).

## Global Constraints
- Operator plane never imports `internal/workspace`; every console write leaves an audit row; VARCHAR columns; goldens regenerated deliberately (`pkg/host` routes); icons named in Go must exist in the lucide export.
- Commit trailer: `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_018g215kepQ6Mkw8dBd3TmTY`.
- Local DB env: `DATABASE_URL`, `AUTH_TEST_DATABASE_URL`, `CONTROLPLANE_TEST_DATABASE_URL`, `TEST_DATABASE_URL` = `postgres://postgres:postgrespassword@localhost:5432/platform_db?sslmode=disable`.

### Task 1: Core console apps, seed migration, history endpoint (backend)
- `backend/internal/operator/apps/builtin.go`: `Builtins` = Profile only, with sections `cp.group.account` (`/cp/profile`) and `cp.group.store` (`/cp/apps`, label `cp.section.store`, icon `store`); new `var Core []Tile` holding the platform (order 10, groups as before minus the store item), tenants (20), ops (30) tiles; `IsCore(id) bool`.
- `store.go`: `Listed` gains `Source string` (`builtin|core|catalog`), `Icon string`, `Category string`; `List` = builtins + core (Runnable true, Installed/Enabled from rows, Version = `config.PlatformVersion`) + catalogue; `Install`/`Upgrade`/`SetEnabled`/`Uninstall` accept core ids (no catalogue lookup; version = platform version; upgrade = rewrite version); `Menus` = builtins + installed&enabled core tiles (Literal false) + catalogue tiles, sorted by Order.
- `Deps.Audit func(ctx, targetID string) ([]operator.AuditEntry, error)`; `handlers.go`: `GET /apps/{id}/history` → `{entries}`; wire from `internal/operator/service.go` (`auditScreen.ListAudit(ctx, "", "console_app", id)`).
- Migration `00109_the_core_console_apps_start_installed.sql`: `INSERT INTO operator.console_apps (app_id, installed_version) VALUES ('nexus.console.platform','core'),('nexus.console.tenants','core'),('nexus.console.ops','core') ON CONFLICT (app_id) DO NOTHING;` (Down: delete those rows).
- Tests: update `TestTheFourBuiltinAppsAreAlwaysThere` → builtins is Profile only, `Menus` on a DB with the seed shows four tiles; core install/uninstall round trip; `List` sources; history returns the install row. Route golden regenerated.

### Task 2: Shared store UI and the console store page (frontend)
- Extract from `app/apps/page.tsx`: `components/store/StoreToolbar.tsx` (title, subtitle, search, filter select, grid/list toggle with a storage key prop), `components/store/AppCard.tsx` (icon tile via `MenuIcon`, version chip, state badge, name, category line, description, optional requirements box, actions slot; grid and list modes). Tenant page uses them; its behaviour and existing tests unchanged.
- `app/cp/apps/page.tsx` rebuilt on them: rows from `cp.consoleApps()`; filter Бүгд/Цөм/Каталог/Суусан (`cp.apps.filter.*`); `gerege_cp_apps_view`; Banner on success/error; actions via `useAction` (Install / Enable / Disable / Uninstall / Upgrade when versions differ) + «Түүх» opening `components/cp/ConsoleAppHistory.tsx` (reads `cp.consoleAppHistory(id)`, lists action, operator, time, reason). Builtin card has no buttons.
- `lib/cp.ts`: `ListedApp` += `source`, `icon`, `category`; `consoleAppHistory(id)`.
- i18n keys `cp.apps.filter.core|catalog|installed`, `cp.apps.source.builtin|core|catalog`, `cp.apps.history_title`, `cp.apps.history_empty`; reuse `app_store.*` keys for shared components.
- Tests: `tests/cp/apps-store.test.tsx` updated (cards, filter, builtin no buttons, install via reason dialog, history dialog); tenant store tests still pass.

### Task 3: Built-in Profile app for every tenant (backend + shell)
- `backend/internal/workspace/menu/menu.go`: prepend app `nexus.profile` (AppName localized «Профайл»/«Profile», group `profile_modules` labelled like the modules group, item `/profile` «Миний данс»/«My account», icon `circle-user`, AppOrder 0, Order 10). Update `internal/apps/menus_test.go` / golden if any.
- `frontend/components/Layout.tsx`: nothing structural (tile comes from menus); confirm the `platform` chrome entry still links to `/apps`/`/profile`; fix any Layout test asserting the rail contents.
- Tests: Go test that a tenant with no apps still gets the profile menu; frontend Layout test renders the Profile tile.

### Task 3b: Profile app — dashboard above «Миний данс», proper design
- Built-in profile tile (`builtin.go`): group `cp.group.account` items in this order: `/cp/profile` (Exact, label `cp.section.dashboard`, icon `gauge`) then `/cp/profile/account` (label `cp.section.profile`, icon `circle-user`); store group unchanged.
- Backend: `GET /me/activity` (operator plane, `internal/operator/operators` or `apps`): the signed-in operator's last 20 `operator_audit` rows (action, target_type, target_id, reason, created_at) plus `last_login_at`, `eid_linked`, `created_at` of the account → `{account:{…}, activity:[…]}`. Route golden regenerated.
- Frontend: `app/cp/profile/page.tsx` = dashboard: identity header (initials avatar, name, e-mail, role `Badge`), three stat tiles (last sign-in, eID linked/not with a link/unlink button, actions in the last 7 days), «Сүүлийн үйлдлүүд» list (action, target, reason, moment via `formatMoment`), quick links (App Store, Операторууд). `app/cp/profile/account/page.tsx` = the account screen redesigned with the console's `Card`s: «Данс» (avatar + fields as a definition grid with muted labels and strong values, role as `Badge`), «Аюулгүй байдал» (change password, eID link/unlink as two rows with description text and a button on the right). Model header/card styling on `app/cp/people/[id]/page.tsx` and `app/cp/page.tsx`.
- `lib/cp.ts`: `myActivity()`; i18n `cp.section.dashboard`, `cp.profile.*` keys (mn/en).
- Tests: `tests/cp/profile.test.tsx` covers the dashboard (activity rendered, eID status) and the account page (password dialog, link button); Go test for `/me/activity` returns the caller's own rows only.

### Task 4: Docs, changelog, verification
- `docs/MODULES.md` note on core vs builtin; CHANGELOG entry; full backend `go test ./...`, frontend icons check/tsc/eslint/vitest; e2e console spec stub `/apps/menus` tiles remain valid (it mocks menus, no change) and add `/apps/{id}/history` to the catch-all if needed.
