# Nexus Plan 7 — Cutover: nexus.gerege.net runs from `gerege-systems/nexus`

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Steps marked **[go-ahead]** change production or another team's repository: stop and get the owner's yes in chat before each one.

**Goal:** nexus.gerege.net is deployed from `gerege-systems/nexus` at 1.83.0, the distributions build against `github.com/gerege-systems/nexus/backend`, and `nexus-gerege-private` is archived — with a rollback ready until the new deploy has been watched.

**Architecture:** Prepare everything that has no production effect first (release 1.83.0, repository settings, runner access, the compose change as a reviewed PR). Then a short, ordered switch: freeze the old repo's deploy, point the host's compose at the new images, turn on `NEXUS_LIVE`, deploy, verify. Then the follow-through that depends on the new repo being live: App Store record, the old module's deprecation, the 16 distribution repos, archive.

**Spec:** `docs/plans/2026-10-29-nexus-new-repo-design.md` — «Шилжүүлэх дараалал» steps 7–8, «Миний гаргасан шийдвэрүүд» (1.83.0 breaking, old module's last release, distribution CI, core-sync by hand).

## What the survey found (2026-10-30)

- **Old repo:** no commits after the freeze point `e732d29f31b4`; its `deploy-dev.yml` still deploys on every `main` push.
- **Deploy path:** `deploy-dev.yml` on the self-hosted runner `[self-hosted, core-dev]` (an organisation runner — not registered to either repo), `ssh deploy@10.130.0.21`, `/opt/nexus`, `docker compose pull` with the run's own `GITHUB_TOKEN`, health on `:8080/health` and `:3000/`, then `https://nexus.gerege.net/health`. Environment `production` exists on the old repo only.
- **Compose:** `erdenebatt/proxmox-gerege-net` `stack/nexus/docker-compose.yml` — three services on `ghcr.io/gerege-systems/nexus-gerege-private/backend:${IMAGE_TAG}`, one on `…/frontend:${IMAGE_TAG}`. The host's copy at `/opt/nexus` is managed from that repo (`setup.sh`).
- **Secrets the new repo's workflows read:** `APPSTORE_PUBLISH_TOKEN` (release.yml, App Store record), `PRIVATE_NEXUS_TOKEN` (reusable distribution workflows, passed in by callers), `GITHUB_TOKEN`. Variables: `NEXUS_LIVE`, `APP_CATALOG_REGISTRY` (optional), `NEXT_PUBLIC_SENTRY_DSN` (optional). The new repo has none set.
- **Distributions importing `nexus-gerege-private` (go.mod and workflows):** app, appstore, center, kiosk, petronet, platform, pos, work, gerege-contract (`*-gerege-nexus`); contract-mn, e-notary-mn, e-property-mn, power-grid-mn, tasker-mn, vending-mn, digital-nomads. Mentions only: nexus-gerege-nodejs-react, appstore-package-builder.

## Global Constraints

- Production changes only on the owner's go-ahead, one step at a time; every step has its check and its rollback written before it runs.
- The database is not touched by the cutover: the same 169 migrations, the same `goose_db_version`; the new image's migrate runs and applies nothing.
- No secret value is read, printed or typed by the agent: the owner sets each secret (`! gh secret set NAME --repo gerege-systems/nexus`).
- CLAUDE.md rules hold in the new repo: release in the feature PR, tag `backend/vX.Y.Z` on the merge commit, deploy from `main`'s CI, no `git add -A`.

---

### Task 1: Release 1.83.0 in the new repo (no production effect)

- [ ] **Step 1:** Branch `release/1.83.0-cutover` is *not* a separate release PR: put it on the next feature PR (the open dev-mock-login PR, or plan 3b's) as its last commit — `node scripts/changelog.mjs collect`, `## [1.83.0] - <date>` with a «Шинэ репо» note (module path `github.com/gerege-systems/nexus/backend`, breaking for distributions), `PlatformVersion = "1.83.0"`.
- [ ] **Step 2:** Merge; tag `backend/v1.83.0` on the merge commit; push the tag. `release.yml` runs; its App Store step is skipped (`NEXUS_LIVE` unset) — expected.
- [ ] **Step 3:** Check: `ghcr.io/gerege-systems/nexus/backend:<merge-sha>` and `…/frontend:<merge-sha>` exist; `go list -m github.com/gerege-systems/nexus/backend@v1.83.0` resolves (GOPRIVATE set).

### Task 2: Repository settings (no production effect)

- [ ] **Step 1:** Create environment `production` on `gerege-systems/nexus` (`gh api -X PUT repos/gerege-systems/nexus/environments/production`), same protection as the old repo's (read it first: `gh api repos/gerege-systems/nexus-gerege-private/environments/production`).
- [ ] **Step 2:** Owner sets `APPSTORE_PUBLISH_TOKEN` on the new repo. Agent checks the name is listed (`gh secret list`), not the value.
- [ ] **Step 3: Runner access.** The `core-dev` runner is an organisation runner; its runner group must allow `gerege-systems/nexus`. Owner (org admin) adds the repo to the group in Settings → Actions → Runner groups, or runs `! gh auth refresh -s admin:org` so the agent can read and set it. Check: a no-op `workflow_dispatch` job on `[self-hosted, core-dev]` in the new repo (a throwaway workflow on a branch, deleted after) picks up and prints `hostname`.
- [ ] **Step 4:** `PRIVATE_NEXUS_TOKEN` (a token the distributions hold): owner widens its repository access to include `gerege-systems/nexus` (fine-grained PAT) — needed before Task 7.

### Task 3: The compose change, reviewed (no production effect yet)

- [ ] **Step 1:** PR on `erdenebatt/proxmox-gerege-net`: `stack/nexus/docker-compose.yml` image names `ghcr.io/gerege-systems/nexus-gerege-private/{backend,frontend}` → `ghcr.io/gerege-systems/nexus/{backend,frontend}`, nothing else. Do not merge yet.
- [ ] **Step 2:** Rollback text in the PR description: the previous image names and the last old-repo SHA running in production (`curl https://nexus.gerege.net/health` → version; `docker compose ps` image tag on the host).

### Task 4: The switch **[go-ahead]**

Done in one sitting, in this order. Before starting, read the running tag on the host (`ssh deploy@10.130.0.21 'cd /opt/nexus && docker compose ps --format "{{.Image}}"'`) — that is the rollback target.

- [ ] **Step 1 [go-ahead]:** Stop the old repo deploying: `gh workflow disable deploy-dev.yml --repo gerege-systems/nexus-gerege-private`. Check: `gh workflow list` shows it disabled.
- [ ] **Step 2 [go-ahead]:** Merge Task 3's PR and put the compose on the host the way `stack/nexus` is managed (its `setup.sh`, or copy `docker-compose.yml` to `/opt/nexus`); do not run `up`. Check: `docker compose config | grep image:` on the host shows the new names.
- [ ] **Step 3 [go-ahead]:** `gh variable set NEXUS_LIVE --body true --repo gerege-systems/nexus`.
- [ ] **Step 4 [go-ahead]:** First rollout: `gh workflow run deploy-dev.yml --repo gerege-systems/nexus -f tag=<1.83.0 merge sha>` (the one manual dispatch; later deploys come from `main`'s CI as CLAUDE.md says). Watch it to the end.
- [ ] **Step 5:** Verify: `https://nexus.gerege.net/health` → `"version":"1.83.0"`; the console host answers; a sign-in with eID works (owner, on the phone); `eid-smoke.yml` passes when dispatched; `docker compose logs migrate` says no migrations applied.
- [ ] **Rollback (if Step 5 fails):** on the host, previous compose (old image names) + `IMAGE_TAG=<rollback target>` `docker compose up -d`; `gh variable delete NEXUS_LIVE`; re-enable the old deploy workflow. Then find the cause before trying again.

### Task 5: App Store and the old module **[go-ahead]**

- [ ] **Step 1:** Re-run `release.yml`'s App Store step for `backend/v1.83.0` now that `NEXUS_LIVE` is on (re-run the job), recording 1.83.0 as `breaking` (module path change). Check the App Store's core release list.
- [ ] **Step 2 [go-ahead]:** Last release of the old module: on `nexus-gerege-private`, a commit adding `// Deprecated: use github.com/gerege-systems/nexus/backend` above `module` in `backend/go.mod`, tagged `backend/v1.82.1`. Its deploy workflow is disabled, so the tag deploys nothing. Check: `go list -m -u github.com/gerege-systems/nexus-gerege-private/backend@v1.82.1` prints the deprecation.

### Task 6: Production checks deferred from plan 2 (read-only) **[go-ahead]**

Plan 2 kept code that may be removable once production confirms it is dead. Read-only queries, run by the owner or with their go-ahead on the host's database:

- [ ] `eid_password` sweep: count of rows the sweep still targets (the query is in `backend/internal/workspace/accounts` — the sweep's own `SELECT`); zero → a removal PR.
- [ ] `SealLegacySigningKeys`: count of unsealed signing keys (the function's own selection); zero → a removal PR.
- [ ] Deprecated `pkg/nexus` wrappers (`Audit`, `Documents`, `Report` helpers, `MenuDefinition` fields): grep the 16 distributions after Task 7; unused → a removal PR (changes `api.txt`; minor-version note).
Each removal is an ordinary PR in the new repo, after the cutover.

### Task 7: The distributions **[go-ahead per repository]**

For each of the 16 repositories, one PR:

- [ ] `go.mod`: `github.com/gerege-systems/nexus-gerege-private/backend vX` → `github.com/gerege-systems/nexus/backend v1.83.0`; imports rewritten (`gofmt`), `go mod tidy`.
- [ ] Workflows: `uses: gerege-systems/nexus-gerege-private/.github/workflows/<x>.yml@<ref>` → `gerege-systems/nexus/.github/workflows/<x>.yml@backend/v1.83.0` (the same reusable workflows exist in the new repo).
- [ ] Core-sync config (`core-sync.yml`, `.env.example` image names) pointed at the new repo/images.
- [ ] mn/en labels are plan 4; not here.
- [ ] Their CI green; merged by the owner's go-ahead (one message can approve a batch).
Order: `platform`, `appstore`, `client`/`app` first (they ship images others use), then the rest. Check at the end: `gh search code "nexus-gerege-private" --owner gerege-systems` lists only the old repo and history files.

### Task 8: Archive **[go-ahead]**

- [ ] **Step 1:** README of the old repo: one line «Moved to gerege-systems/nexus» (commit, no deploy — workflow disabled).
- [ ] **Step 2 [go-ahead]:** `gh repo archive gerege-systems/nexus-gerege-private`. Images under `ghcr.io/gerege-systems/nexus-gerege-private/*` are left (rollback history); retention later.
- [ ] **Step 3:** Remove `scripts/parity.sh` from the new repo (its own header says it goes when the old repo is archived) and the `docs/plans` mentions of «until NEXUS_LIVE» that are now history.

## Rulings already made

- **Cut over before plans 3b–6.** The design put the cutover last; but `main` of the new repo is behaviour-identical to production (parity, tests, local run), and every week both repos live is the anti-goal «хоёр репо зэрэг амьд байх хугацаа уртсах». Plans 3b–6 continue in the new repo after. — Cost if wrong: none for production; distributions move once instead of after plan 4.
- **The first rollout is a manual `workflow_dispatch`.** The cutover has no CI run to follow; every later deploy comes from `main`'s CI. — Cost if wrong: none.
- **The compose change is a reviewed PR on `proxmox-gerege-net`**, applied on the host the way that repository applies it, not edited on the host directly. — Cost if wrong: a slower switch.
