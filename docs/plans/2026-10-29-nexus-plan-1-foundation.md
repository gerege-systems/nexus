# Nexus Plan 1 — Foundation: the new repo, a faithful copy, green CI

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `gerege-systems/nexus` exists with the code of `nexus-gerege-private` at its 1.82.0 freeze point, under the Go module `github.com/gerege-systems/nexus/backend`, minus the files the design drops, and its CI is green — behaviour identical to the old repo, nothing deployed from it yet.

**Architecture:** One commit of the frozen tree (no history), then small commits that rename paths, prune, and switch off everything that acts on production (deploy, release recording, eID smoke) until the cutover plan turns it on. Parity with the old repo is proven by the golden files both repos carry and by the frontend route list.

**Tech Stack:** Go 1.26 (goose migrations), Next.js 16 / TypeScript, GitHub Actions, ghcr.io.

**Spec:** `docs/plans/2026-10-29-nexus-new-repo-design.md` (committed in Task 1; Mongolian).

**Later plans (not this one):** 2 backend restructure · 3 frontend restructure (themes, features/, one API layer) · 4 mn/en only (backend + SDK + UI) · 5 native · 6 docs · 7 cutover (deploy, runner, images, App Store, distribution repos, archive).

## Global Constraints

- Repo: `gerege-systems/nexus`, private, default branch `main`, no history from the old repo.
- Go module: `github.com/gerege-systems/nexus/backend`. No other path change in this plan.
- Version stays `1.82.0` in `backend/internal/kernel/config/version.go`; the first release of the new repo is `1.83.0` (plan 7).
- Code and code comments English; docs Mongolian. Only files this plan touches follow it now; the rest is plans 2–6.
- Nothing in this plan may act on production: no deploy, no App Store record, no eID smoke against nexus.gerege.net.
- Stage files by name; never `git add -A` (the old repo's `CLAUDE.md` rule carries over).
- Commits end with the session's `Co-Authored-By` / `Claude-Session` lines.

## Review Focus

1. A Go import, `go:embed` path, golden file or build tag still naming `nexus-gerege-private` → `git grep -n nexus-gerege-private` must print nothing outside `CHANGELOG.md` history lines (Task 3).
2. A doc or code link to a pruned file (`docs/*_EN.md`, `docs/superpowers/*`, `ppt/`) → `node scripts/check-doc-links.mjs` and `node frontend/scripts/check-shell-links.mjs` pass (Task 2).
3. The frontend docs app still reads `docs/mkdocs/pages.mjs` → keep that file; `node frontend/scripts/generate-docs.mjs` succeeds (Task 2).
4. A workflow that deploys, records a release or pings production firing from the new repo → each is gated on `vars.NEXUS_LIVE == 'true'`, unset (Task 4).
5. Behaviour drift hidden by the move → `scripts/parity.sh <old-sha>` prints identical route lists and golden files (Task 5).

---

### Task 0: Freeze point in the old repo

**Files:** none in the new repo.

- [ ] **Step 1:** In `nexus-gerege-private`, merge the open URL refactor PRs in order — fonts (#379, 1.80.1), `/apps` (#378, 1.81.0), app landings (`refactor/app-landings`, 1.82.0) — each tagged on its merge commit, each deploy green on `/health`.
- [ ] **Step 2:** Record the freeze commit: `FREEZE_SHA=$(git rev-parse origin/main)`; check `git show $FREEZE_SHA:backend/internal/kernel/config/version.go | grep 1.82.0`.

### Task 1: Create the repo with the frozen tree

**Files:**
- Create: the whole tree from `git archive $FREEZE_SHA`
- Create: `docs/plans/2026-10-29-nexus-new-repo-design.md`, `docs/plans/2026-10-29-nexus-plan-1-foundation.md`

- [ ] **Step 1:** `gh repo create gerege-systems/nexus --private --description "Gerege Nexus platform"`.
- [ ] **Step 2:** In an empty directory: `git init -b main`, `git -C <old> archive $FREEZE_SHA | tar -x`, copy the two plan files into `docs/plans/`.
- [ ] **Step 3:** Commit everything as one commit: `chore: Gerege Nexus at 1.82.0 (nexus-gerege-private@<FREEZE_SHA>)` and push to `main`. The message names the source SHA; that is the only link to the old history.

### Task 2: Prune what the design drops

**Files:**
- Delete: `ppt/`, `docs/superpowers/`, `docs/mkdocs/{build.sh,deploy.sh,Dockerfile,README.md,stage.mjs}` (keep `docs/mkdocs/pages.mjs` — the frontend docs app reads it), `docs/README_{EN,ZH,RU,FR,ES,AR}.md`, `docs/DEVELOPMENT_EN.md`, `docs/SECURITY_EN.md`, `catalog/apps.json`, `.github/workflows/publish-catalog.yml`, `.github/workflows/record-core-release.yml`, `scripts/core-boundary-metric.sh`
- Modify: every file that links to them (found by the checks below); `.github/workflows/ci.yml` shellcheck list if it names the deleted script
- Replace: `CHANGELOG.md` with a header and one line: `## [Unreleased]` — "Шинэ репо; 1.82.0 хүртэлх түүх: gerege-systems/nexus-gerege-private".

- [ ] **Step 1:** Delete the files above with `git rm`.
- [ ] **Step 2:** Run `node scripts/check-doc-links.mjs` — expect it to list broken links; fix each by removing the link or pointing at the Mongolian original.
- [ ] **Step 3:** Run `node scripts/check-doc-links.mjs`, `node frontend/scripts/check-shell-links.mjs`, `cd frontend && node scripts/generate-docs.mjs` — all pass. If `docs/mkdocs/pages.mjs` lists a deleted page, drop the entry; if `generate-docs.mjs` imports `stage.mjs`, keep `stage.mjs`.
- [ ] **Step 4:** Check `scripts/changelog.mjs` (CI changelog guard) accepts the new `CHANGELOG.md` with version.go at 1.82.0: run `node scripts/changelog.mjs check` (or the command `ci.yml` runs) — pass; if it requires a `## [1.82.0]` heading, add `## [1.82.0] - 2026-10-29` with the one history line under it instead.
- [ ] **Step 5:** Commit `chore: drop what the new repo does not carry`.

### Task 3: Rename the Go module

**Files:**
- Modify: `backend/go.mod` (`module github.com/gerege-systems/nexus/backend`), every `.go` file importing the old path, `backend/testdata/canary` module path and its go.mod `replace` if any, golden files under `backend/**/testdata/` that print import paths, `deploy/Dockerfile` and `.github/workflows/*.yml` lines naming the path (ldflags `-X …/config.PlatformVersion`, govulncheck/gosec targets), `README.md` / docs badges and links.

- [ ] **Step 1:** Replace `github.com/gerege-systems/nexus-gerege-private` with `github.com/gerege-systems/nexus` in every tracked text file except `CHANGELOG.md` (one `perl -pi -e` over `git ls-files`), then `gofmt -l backend` prints nothing (import blocks re-sort).
- [ ] **Step 2:** Replace remaining bare `nexus-gerege-private` (badges, `repos/gerege-systems/nexus-gerege-private/...` API paths in workflows, image prefix strings) with `nexus`; review each hit by hand — none may point at the old repo on purpose except the CHANGELOG line from Task 2.
- [ ] **Step 3:** Verify: `git grep -n nexus-gerege-private -- . ':!CHANGELOG.md'` prints nothing; `cd backend && go build ./... && go vet ./... && go test ./...` passes (DB tests skip without `TEST_DATABASE_URL`, as in the old repo); `go test ./pkg/nexus/ ./pkg/host/ ./internal/workspace/app/` passes — the `api.txt`, `routes.txt`, `route_chains.txt` goldens match unchanged.
- [ ] **Step 4:** Build the canary the way `downstream.yml` does and see it pass.
- [ ] **Step 5:** Commit `chore: Go module github.com/gerege-systems/nexus/backend`.

### Task 4: Switch off everything that acts on production

**Files:**
- Modify: `.github/workflows/deploy-dev.yml`, `release.yml`, `eid-smoke.yml`, `ghcr-retention.yml`

- [ ] **Step 1:** Add `if: vars.NEXUS_LIVE == 'true'` to the top-level job(s) of `deploy-dev.yml`, `eid-smoke.yml`, and to the App Store recording step/job of `release.yml` (the GitHub-release creation may stay). Leave `NEXUS_LIVE` unset; plan 7 sets it at cutover.
- [ ] **Step 2:** `ghcr-retention.yml`: keep — it prunes this repo's own packages (`ghcr.io/gerege-systems/nexus/*`), not the old ones; confirm the package names it targets come from `github.repository`.
- [ ] **Step 3:** `ci.yml`: confirm images push to `ghcr.io/gerege-systems/nexus/<component>` (derived from `github.repository`) and that `vars.NEXT_PUBLIC_SENTRY_DSN` is optional (unset → build still passes).
- [ ] **Step 4:** Validate syntax: `actionlint` if available, else `yq '.' .github/workflows/*.yml >/dev/null`.
- [ ] **Step 5:** Commit `ci: nothing touches production until NEXUS_LIVE`.

### Task 5: Parity script

**Files:**
- Create: `scripts/parity.sh` — usage `scripts/parity.sh <path-to-old-checkout> <old-sha>`

- [ ] **Step 1:** Write the script: for both trees print (a) the sorted frontend URL list derived from `frontend/app/**/{page,route}.ts(x)` with route groups stripped (the same normalisation `frontend/scripts/check-shell-links.mjs` uses), (b) `backend/pkg/host/testdata/routes.txt`, (c) `backend/internal/workspace/testdata/route_chains.txt`, (d) `backend/pkg/nexus/testdata/api.txt` with the module path normalised, (e) the list of `backend/db/migrations/*.sql` names; `diff` each pair; exit non-zero on any difference.
- [ ] **Step 2:** Run it against the old checkout at `$FREEZE_SHA` — expect exit 0, five "identical" lines.
- [ ] **Step 3:** Commit `chore: parity check against the old repo`.

### Task 6: Repo rules and README

**Files:**
- Create: `CLAUDE.md` — the old rules (release in the feature PR, tag `backend/vX.Y.Z` on the merge commit, deploy from `main`'s CI, no `git add -A`, menu groups by content) plus: code and comments English, docs Mongolian; UI and API languages mn/en only (from plan 4 on); nothing acts on production until `NEXUS_LIVE`.
- Modify: `README.md` — Mongolian, short: what Nexus is, layout of the tree, how to run (`make`), where docs live; the CI badge points at `gerege-systems/nexus`.

- [ ] **Step 1:** Write both files.
- [ ] **Step 2:** `node scripts/check-doc-links.mjs` passes.
- [ ] **Step 3:** Commit `docs: repo rules and README for the new repo`.

### Task 7: CI green on `main`

- [ ] **Step 1:** Push; watch `gh run list --repo gerege-systems/nexus --branch main`. Every workflow that runs on push is green: CI (lint, 4 test shards, frontend build incl. Playwright, images), security, downstream, native-clients (if path filters fire).
- [ ] **Step 2:** Any red job: read its log, fix the cause in a commit (no reruns of deploys — there are none yet; reruns of a flaky external fetch allowed once).
- [ ] **Step 3:** Confirm `deploy-dev`, `eid-smoke` show as skipped, and `ghcr.io/gerege-systems/nexus/backend:<sha>`, `…/frontend:<sha>` exist.
- [ ] **Step 4:** Report: repo URL, the freeze SHA, parity output, CI run links.
