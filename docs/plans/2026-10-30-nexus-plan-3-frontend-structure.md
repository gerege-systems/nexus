# Nexus Plan 3 — Frontend structure

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `frontend/` has the design's layout — `src/app` (routes), `src/features/<name>/`, `src/shell/`, `src/shared/` — with kebab-case file names, Prettier formatting checked in CI, and ratchets that stop files growing past 500 lines and pages past 30, while every URL, test and build output stays the same.

**Architecture:** One codemod (`frontend/scripts/move-files.mjs`) moves files by a map and rewrites every import specifier that resolves to a moved file; the type checker, the unit tests, the Next build, the URL parity list and the end-to-end suite prove nothing broke. No component changes behaviour in this plan. Formatting happens last, in its own commit, so git still sees the moves as renames.

**Tech Stack:** Next.js 16, TypeScript 5.9, vitest 5, Playwright, ESLint 9; Prettier (new dev dependency).

**Spec:** `docs/plans/2026-10-29-nexus-new-repo-design.md` — «Зорилтот бүтэц» (`frontend/src/{app,features,shell,shared}`), «Frontend — юу өөрчлөгдөх вэ».

**The frontend part of the spec is four plans.** This is the first; each later one starts from this layout.
- **3 (this): structure** — the tree, names, formatting, ratchets. Mechanical.
- **3b: one API layer** — `shared/api/request.ts` as the only `request()` (folding `lib/cp.ts`'s and the raw `fetch` in contracts, esign, miniapp, reports), each feature's `api.ts` on it, `useResource` for loading state.
- **3c: themes** — classic and v2 as one component per screen plus a theme file each (`PersonHome`/`PersonHomeV2`, `Health`/`HealthV2`, the `"v2"` branches in Layout, UserMenu, NotificationBell, AICopilot, Console), `v2.css`, `landing.css`, `.gp-*`, `--gerege-*` onto `@gerege-systems/ui` tokens.
- **3d: thin pages and shared helpers** — every `page.tsx` ≤ 30 lines (77 of 141 are longer), the duplicated `CopyButton`, `StatusBadge`, `stripPort`, `Field` … once in `shared/`; the ratchet lists from this plan go to empty.

## Global Constraints

- Every URL stays: `scripts/parity.sh` prints `identical: frontend URLs` (its `frontend_urls` reads `frontend/src/app` after Task 3).
- No behaviour change: `npx tsc --noEmit`, `npm run lint` (0 errors), `npm test` (100 files, 649 tests at the start), `npm run build`, `links:check`, `api:check`, `host:check`, `pwa:check`, `icons:generate -- --check` all pass after every task; Playwright passes in CI.
- File names kebab-case (`PersonHomeV2.tsx` → `person-home-v2.tsx`); exported identifiers unchanged. Next's reserved names (`page.tsx`, `layout.tsx`, `route.ts`, `error.tsx`, `not-found.tsx`, `global-error.tsx`, `manifest.ts`, `providers.tsx`, `opengraph-image.tsx` …), route-group and dynamic segment folders are kept as they are.
- Import alias stays `@/*`, now mapped to `./src/*`.
- `frontend/tests/` stays where it is (only its imports and path strings change); colocating tests is not this plan.
- Code and comments English; `frontend/AGENTS.md` (the developer guide for this tree) is rewritten for the new layout.
- Branch `refactor/frontend-structure` in `gerege-systems/nexus`, one PR, merged when CI is green; one `changelog.d/` entry; no version bump. Stage by name, never `git add -A`.

## Review Focus

1. A path held in a string rather than an import — `readFileSync(join(root, "..", "components", …))` in a test, a `scripts/*.mjs` checker globbing `app/**`, `vi.mock("@/lib/…")`, `next/dynamic(() => import("@/components/…"))` → the codemod must rewrite `import()`/`vi.mock()` specifiers, and every task greps the old directory names in `tests/`, `scripts/`, configs; a checker script that globs an empty tree must fail, not pass (Task 3 test).
2. Next.js file conventions under `src/` — `proxy.ts`, `instrumentation.ts`, `instrumentation-client.ts` must sit in `src/` or Next silently stops running them (no host rewrites, no Sentry) → Task 3 checks `next build` output lists the proxy (middleware) and the host smoke test passes.
3. A case-only rename on macOS (case-insensitive FS) — `Layout.tsx` → `layout.tsx` next to Next's own `layout.tsx` meaning, or `X.tsx` → `x.tsx` in the same directory → git sees no change and the import resolves locally but fails on Linux CI. The codemod refuses a target that collides case-insensitively with another file, and renames through a temporary name.
4. CSS `@import` and `url()` paths relative to a moved stylesheet (`app/globals.css`, `components/line/*.css`) → the build passes and the page is unstyled; Task 3/5 build and diff `.next/static/css` bundle sizes before/after (± 1%).
5. A lib file imported by both a feature and the shell placed inside the feature → shell imports a feature, the layering the design wants is inverted. Task 6's ratchet test fails on any `src/shell` or `src/shared` import of `src/features`.

---

### Task 1: The codemod

**Files:**
- Create: `frontend/scripts/move-files.mjs`, `frontend/tests/move-files.test.mjs`

**Interfaces — Produces:**
- `planMoves(root: string, map: Array<[from: string, to: string]>): Move[]` — expands directory entries to files; `Move = { from: string, to: string }` (paths relative to `frontend/`). Throws on a target that exists or that collides case-insensitively with another target or an untouched file.
- `rewriteSpecifiers(source: string, fileFrom: string, fileTo: string, moves: Move[]): string` — rewrites string specifiers in `from "…"`, `import "…"`, `import("…")`, `export … from "…"`, `require("…")`, `vi.mock("…")`, `vi.importActual("…")`, and CSS `@import "…"`/`url(…)` that resolve (with `.ts`, `.tsx`, `.mjs`, `.js`, `.css`, `/index.*`) to a moved file, or that are relative and whose own file moved. Alias specifiers stay alias (`@/…`), relative stay relative; extension and `index` omission are preserved as written.
- CLI: `node scripts/move-files.mjs <map.json>` — `git mv` each move (via a temporary name when only the case changes), then rewrites every `*.ts`, `*.tsx`, `*.mjs`, `*.css` under `frontend/` except `node_modules`, `.next`.

- [ ] **Step 1: Write the failing tests** in `tests/move-files.test.mjs` on a temp fixture tree:

```js
test("an alias import of a moved file follows it")              // "@/components/home/PersonHome" → "@/features/home/person-home"
test("a relative import inside a moved file still resolves")    // ./PersonHomeV2 next to it, both moved → "./person-home-v2"
test("a relative import of an unmoved file from a moved one is re-pointed") // "../../lib/x" depth changes
test("vi.mock and dynamic import specifiers are rewritten")
test("a CSS @import relative to a moved stylesheet is re-pointed")
test("an extension written in the specifier is kept")           // "@/lib/safeReturnPath.mjs" → "@/shared/safe-return-path.mjs"
test("a case-insensitive collision is refused")                 // two targets x.tsx and X.tsx
test("a directory entry expands to its files")
```

- [ ] **Step 2:** `npx vitest run tests/move-files.test.mjs` — Expected: FAIL (`Cannot find module '../scripts/move-files.mjs'`).
- [ ] **Step 3:** Implement. Resolve with plain `fs`/`path`; no new dependency.
- [ ] **Step 4:** `npx vitest run tests/move-files.test.mjs` — Expected: 8/8 PASS. Add `tests/move-files.test.mjs` to nothing else: vitest's `tests/**` include already picks it up.
- [ ] **Step 5:** Commit `chore(frontend): a codemod that moves files and their imports`.

### Task 2: Prettier, configured and wired, not yet applied

**Files:** `frontend/package.json` (devDependency `prettier` at an exact version, script `"format": "prettier --write ."`, `"format:check": "prettier --check ."`), `frontend/.prettierrc.json`, `frontend/.prettierignore` (`.next`, `node_modules`, `public`, `content`, generated files: `lib/icons.generated.ts`, `lib/i18n/bundles/**`, the docs output of `generate-docs.mjs`).

- [ ] **Step 1:** Pick the options that match the code as written, so Task 8's diff is whitespace the code already mostly has: run `npx prettier --check .` with each candidate (`printWidth` 100/120/140, `singleQuote` false, `trailingComma` "all", `semi` true) and keep the one with the fewest files reported. Record the counts in the ledger.
- [ ] **Step 2:** `npm run format:check` — Expected: FAIL listing files (formatting is applied in Task 8; CI does not run it yet).
- [ ] **Step 3:** Commit `chore(frontend): prettier config`.

### Task 3: `src/` — routes and Next's root files

**Moves** (by the codemod; names already conventional, no kebab-case here): `app/` → `src/app/`; `proxy.ts`, `instrumentation.ts`, `instrumentation-client.ts` → `src/`.

**Files:** `tsconfig.json` (`"@/*": ["./src/*"]` — until Tasks 4–5 move `components/` and `lib/`, add `"@/components/*": ["./components/*"]`, `"@/lib/*": ["./lib/*"]`, removed in Task 5), `vitest.config.mts` alias, `next.config.ts` if it names paths, `eslint.config.mjs` globs, `scripts/*.mjs` that glob or read `app/` (`check-shell-links`, `check-api-boundaries`, `check-control-plane-host`, `i18n-layout`, `generate-docs` output dir), tests reading `app/` (`tests/first-load-weight`, `auth-boundaries`, `control-plane-host`, …), `../scripts/parity.sh` (`frontend_urls` reads `$1/frontend/app` for the old tree and `$1/frontend/src/app` when it exists).

- [ ] **Step 1: The guard first.** Give each checker that walks the route tree (`check-shell-links`, `check-api-boundaries`, `check-control-plane-host`) a `--count` flag (print how many source files it read, exit 0) and point its root at `src/app`. Add `tests/checkers-read-something.test.mjs`: each checker's `--count` is greater than 0. Run it — Expected: FAIL, 0 files (`src/app` does not exist yet). The move makes it pass, and after that it stops a checker from going quietly vacuous.
- [ ] **Step 2:** Run the codemod with the map; update the configs and path strings above. `git grep -nE "['\"\`(/]app/|join\([^)]*['\"]app['\"]" -- frontend/scripts frontend/tests frontend/*.ts frontend/*.mjs` — read every hit; each points at `src/app` or is a URL, not a path.
- [ ] **Step 3:** Verify: the Global Constraints command list; `npm run build` output names the proxy (`ƒ Proxy (Middleware)` line); `npm run host:smoke` passes; `tests/checkers-read-something.test.mjs` PASS; CSS bundle total in `.next/static/css` within ±1 % of the build before the move (record both); `../scripts/parity.sh <old-checkout> e732d29f31b4` → `identical: frontend URLs`.
- [ ] **Step 4:** Commit `refactor(frontend): routes and Next's root files under src/`.

### Task 4: `src/shared/` and `src/shell/`

**Map** (kebab-case targets):

| from | to |
|---|---|
| `lib/api/client.ts`, `lib/api.ts`, `lib/apiBase.ts`, `lib/apiError.ts` | `src/shared/api/{client,index,base,error}.ts` |
| `lib/i18n/` | `src/shared/i18n/` (contents keep their names except kebab-case) |
| `lib/useResource.ts`, `lib/useUnsavedChanges.ts`, `lib/urlState.ts` | `src/shared/hooks/use-resource.ts`, `use-unsaved-changes.ts`, `url-state.ts` |
| `lib/datetime.ts`, `lib/dialog.ts`, `lib/externalUrl.ts`, `lib/returnTo.ts`, `lib/safeReturnPath.mjs`, `lib/locale.ts`, `lib/textcut*` if present | `src/shared/<kebab>` |
| `components/Layout.tsx`, `ShellParts.tsx`, `UserMenu.tsx`, `NotificationBell.tsx`, `LanguageSwitcher.tsx`, `PageHeader.tsx`, `ModuleFrame.tsx`, `BrandAccent.tsx`, `ProviderMark.tsx`, `AppHistory.tsx`, `EmbedSettings.tsx` | `src/shell/<kebab>.tsx` |
| `lib/shell.ts`, `theme.tsx`, `brand*.ts(x)`, `permissions.tsx`, `publicRoutes.ts`, `moduleFrame.ts`, `icons.tsx`, `icons.generated.ts`, `tones.ts`, `access.ts`, `workspaceKind.mjs`, `controlPlaneHost.mjs` | `src/shell/<kebab>` |

**Rule for a `lib/` root file not named here:** the codemod's `--report` lists, per file, the feature directories of its importers (from Task 5's map). One feature → that feature (Task 5); two or more features, or any `src/shell` importer → `src/shared/`. Ledger each placement the rule decided.

**Files:** the moves; `scripts/generate-icon-map.mjs` (writes `icons.generated.ts`), `scripts/i18n-*.mjs`, `scripts/export-native-auth-i18n.mjs` (read `lib/i18n`), `.prettierignore` paths; tests reading these files by path.

- [ ] **Step 1:** Run the codemod with the map.
- [ ] **Step 2:** `git grep -nE "lib/(i18n|api|icons|theme|brand)|components/(Layout|UserMenu|ShellParts)" -- frontend/scripts frontend/tests frontend/*.ts frontend/*.mjs frontend/.prettierignore` — each hit updated or a non-path.
- [ ] **Step 3:** Verify: Global Constraints list; `npm run icons:generate -- --check` and `npm run i18n:check -- --warn` read the new paths (non-zero counts in their output).
- [ ] **Step 4:** Commit `refactor(frontend): src/shared and src/shell`.

### Task 5: `src/features/<name>/`

**Map** — a feature directory is named for what a person uses (kebab-case); each takes its `components/<x>/`, its `lib/api/<x>.ts` as `api.ts` (or `api/<y>.ts` when there are several), and its single-feature `lib/` files:

| feature | from |
|---|---|
| `auth` | `components/auth/`, `EIDLogin`, `EIDReturn`, `EIDWidget`, `SignInFrame`, `SignInScene`, `TenantChoices`; `lib/signIn`, `eidProvider`, `eidSession`, `passkey`, `redeemCode`, `components/eid/` |
| `ai` | `components/AICopilot`; `lib/api/ai` |
| `backups`, `dev`, `docs`, `dwh`, `monitor`, `overview`, `pay`, `profile`, `organisation`, `kiosk` | `components/<same>/`, matching `lib/<same>*`, `lib/kiosk/`, `lib/api/kiosk`, `lib/docs`, `lib/orgProfile`, `lib/workspaceLanding` |
| `bank` | `components/bank/`, `lib/api/bank` |
| `console` | `components/cp/`, `lib/cp.ts`, `cpJobs`, `consoleApp`, `configLabel`, `auditAction`, `setup` |
| `documents` | `components/documents/`, `lib/contracts`, `lib/api/documents` |
| `esign` | `components/esign/`, `lib/esign` |
| `home` | `components/home/`, `lib/personScreens` |
| `landing` | `components/landing/`, `components/motion/`, `lib/landing*.ts` |
| `line` | `components/line/`, `lib/deviceLine` |
| `miniapp` | `components/miniapp/`, `lib/miniapp/`, `lib/miniappLanding`, `lib/api/miniapp*.ts` (as `api/<kebab>.ts`) |
| `store` | `components/store/`, `lib/storefront`, `lib/api/store`, `lib/api/appstore` |
| `reports`, `integrations`, `sso-clients`, `urtuu` | `lib/api/<same>` (screens stay in `src/app` until 3d) |
| `services` | `lib/services` if single-feature by the Task 4 rule |

**Files:** the moves; `tsconfig.json` (drop the `@/components/*`, `@/lib/*` transition entries — `components/` and `lib/` are empty and deleted); `scripts/check-api-boundaries.mjs` (it guards the core client's paths: point it at `src/shared/api/client.ts` and `src/features/*/api*`); tests reading `components/…` (`tests/cp/*`, `tests/dark-mode`, `tests/person-screens`, `tests/sign-in-errors` …); `frontend/AGENTS.md` route/feature table.

- [ ] **Step 1:** Run the codemod. `ls frontend/components frontend/lib` → no such directory.
- [ ] **Step 2:** `git grep -nE "(@/|['\"/])(components|lib)/" -- frontend ':!frontend/node_modules'` prints nothing.
- [ ] **Step 3:** Verify: Global Constraints list; CSS bundle ±1 %; parity URLs identical.
- [ ] **Step 4:** Commit `refactor(frontend): one folder per feature`.

### Task 6: Layering and size ratchets

**Files:** Create `frontend/tests/structure.test.mjs`, `frontend/tests/structure-allowlist.json`.

- [ ] **Step 1: Write the tests:**

```js
test("shell and shared import no feature")            // no file under src/shell or src/shared imports @/features/… or a relative path into src/features
test("a feature imports no other feature's internals") // features/a may import features/b only through features/b/index.ts, or not at all; existing cross-imports listed in allowlist.crossFeature with a reason
test("no file is longer than 500 lines unless listed") // allowlist.long: { path: lines-at-listing }; a listed file may not grow; a listed file now ≤ 500 fails until removed
test("no page.tsx is longer than 30 lines unless listed") // allowlist.thickPages, same shrink-only rule
test("file names are kebab-case")                     // src/** except Next reserved names, route groups, [segments]
```

- [ ] **Step 2:** Run with an empty allowlist — Expected: FAIL, listing the 28 long files, the 77 thick pages and the existing cross-feature imports. If "shell and shared import no feature" fails, that is a Task 4/5 placement wrong: move the file (shared), do not list it.
- [ ] **Step 3:** Fill the allowlist from the failure output (cross-feature entries each with a one-line reason). Run → PASS.
- [ ] **Step 4:** Commit `test(frontend): layering, size and naming ratchets`.

### Task 7: Docs for the new tree

**Files:** `frontend/AGENTS.md` (route-group table stays; add the `src/` map: what goes in `features/<name>/`, `shell/`, `shared/`, how a new feature is added, the ratchet rules and the codemod), `frontend/CLAUDE.md` if it repeats paths, `docs/*.md` path text that names `frontend/components/` or `frontend/lib/` (path text only; prose is plan 6).

- [ ] **Step 1:** Write. `node scripts/check-doc-links.mjs` (repo root) passes; `git grep -nE "frontend/(components|lib|app)/" -- docs ':!docs/plans'` prints nothing.
- [ ] **Step 2:** Commit `docs(frontend): the src layout`.

### Task 8: Format

- [ ] **Step 1:** `npm run format` once. Then `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` — all pass (formatting cannot change behaviour; this proves it).
- [ ] **Step 2:** Add `format:check` to `ci.yml`'s frontend job after Lint (`- name: Format` / `run: npm run format:check`); add the format commit's SHA to `.git-blame-ignore-revs` at the repo root.
- [ ] **Step 3:** Commit the formatting alone as `style(frontend): prettier` (no other change in it), then the CI line and blame-ignore as `ci(frontend): format check`.

### Task 9: PR, CI, parity

- [ ] **Step 1:** `changelog.d/2026-10-30-frontend-structure.md` (Mongolian: frontend бүтэц — `src/{app,features,shell,shared}`, kebab-case, Prettier; URL, ажиллагаа өөрчлөгдөөгүй). Push `refactor/frontend-structure`; open the PR.
- [ ] **Step 2:** CI green — including Playwright and the host smoke test. A red job: read the log, fix the cause.
- [ ] **Step 3:** `scripts/parity.sh <old-checkout> e732d29f31b4` → five `identical`.
- [ ] **Step 4:** Merge; CI green on `main`; deploy skipped.

---

## Rulings already made

- **Four plans, not one.** The spec's frontend section mixes a mechanical restructure with three behaviour-touching changes (the API layer, the theme merge, thin pages). Doing them in one branch would put a 90k-line move and a visual redesign in one review. — Cost if wrong: three more PR rounds.
- **Tests stay in `frontend/tests/`.** Colocating 111 test files is a second move of everything; the spec's "тест feature бүрт" is met when 3d thins the pages and each feature owns its screens. — Cost if wrong: one more codemod run.
- **Placement of shared `lib/` files is decided by who imports them** (Task 4 rule), not by name. — Cost if wrong: a file in shared that one feature uses, fixable by one codemod line.
- **Prettier options chosen by the fewest-changes run** (Task 2): the team's style is what the code already is. — Cost if wrong: a reformat later.
