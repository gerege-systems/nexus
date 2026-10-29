# Internal development guide

**Gerege Nexus** (`gerege-systems/nexus-gerege-private`, Go module `github.com/gerege-systems/nexus-gerege-private/backend`) is a private project.
This guide is for the authorized development team.

<p>
  <a href="../DEVELOPMENT.md"><img src="assets/icons/flag-mn.png" width="18" height="18" alt=""> Монгол</a>
  &nbsp;·&nbsp;
  <img src="assets/icons/flag-en.png" width="18" height="18" alt=""> <b>English</b>
</p>

---

## Maintainers

- **Gerege Systems Development Team** ([@gerege-systems](https://github.com/gerege-systems))
- **Gemini AI**, **Claude AI**

---

## Development workflow

### 1. Reporting bugs

Check the open issues first so you don't file a duplicate. A good report
includes:

- Clear steps to reproduce.
- Your environment (Go version, Node.js version, OS, PostgreSQL version).
- Expected versus actual behaviour, with logs where possible.

### 2. Suggesting enhancements

Describe the use case, the problem you are solving and the solution you have in
mind.

### 3. Submitting pull requests

1. **Create a branch** — `git checkout -b feature/amazing-feature`.
2. **Follow the code conventions**:
   - Backend: Go 1.26+, `gofmt` formatting, structured logging with `slog`,
     explicit error handling.
   - Frontend: Next.js 16 App Router, TypeScript strict mode, Tailwind CSS.
3. **Write tests** — new backend logic ships with `*_test.go` coverage.
4. **Run the verification suite**:

   ```bash
   # Backend: format, static analysis, tests
   cd backend
   gofmt -l .
   go vet ./...
   go test -race ./...
   golangci-lint run

   # Frontend: typecheck and build
   cd ../frontend
   npx tsc --noEmit
   npm run build
   ```

5. **Commit messages** follow
   [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat: add invoice management module`
   - `fix: resolve stock level calculation rounding`
   - `docs: update module authoring guide`
6. **Open the PR** against `main`. Lint, tests, the frontend build and the
   security scans must all be green.

---

## Adding a new business app

Business modules do not live in this repository but in a **distribution
repository** — `backend/internal/apps` is the assembly point and is empty on
purpose.

1. In the distribution repository, create a package (`modules/<module_name>/`)
   that implements the `nexus.Module` interface from `backend/pkg/nexus`.
2. Call `nexus.Register(m)` from its constructor; if it brings its own schema,
   also `nexus.Migrations(id, fs)` (it runs under its own
   `public.goose_db_version_<slug>` table). The distribution's `main.go`
   constructs its modules and calls `host.Run`.
3. Add `catalog/manifests/<slug>.json` (it must match `Manifest` in
   `pkg/catalog` exactly — a malformed manifest stops the server from booting),
   `catalog/chronicle/<slug>.json`, and an entry in the distribution's
   `catalog/apps.json`. An installation refuses a module the binary carries but
   the catalogue does not name.
4. Screens live in the core shell under `frontend/app/(apps)/apps/<slug>/`; register
   the app's dictionary from that route's `layout.tsx`
   ([Translation](TRANSLATION.md)).

[Writing an app](MODULES.md) walks through this in detail, and
[Distribution](DISTRIBUTION.md) describes the contract with the core.

---

## Pull requests that touch `backend/pkg/nexus`

This package is the ecosystem's contract: every distribution repository compiles
against it and pins it by tag. Therefore:

- **CODEOWNERS review is required** (`.github/CODEOWNERS`).
- If the exported surface changes, run `go test ./pkg/nexus -update` and include
  the `testdata/api.txt` diff in the PR. That diff tells the review exactly what
  the contract gained or lost.
- A breaking change goes deprecation → one major cycle. The rules are in the
  "Хувилбарын амлалт" (versioning promise) section of [Writing an app](MODULES.md).

---

<a id="харагдацыг-тохируулах-theme"></a>

## Theming a deployment

The whole UI is built on `@gerege-systems/ui`, and the single source of tokens
is the library's `theme.css`. The legacy `--gerege-*` names are aliases of those
tokens (`frontend/app/globals.css`). So every installation tunes its look on
ui.gecore.mn/#theme and supplies only what **Get code** hands out:

1. The `<html>` attributes it names → the `BRAND_THEME_STYLE`,
   `BRAND_THEME_DEPTH`, `BRAND_THEME_RADIUS` and `BRAND_THEME_ACCENT`
   environment variables.
2. The printed `:root` / `.dark` block → a `./brand/theme.css` file with
   `BRAND_THEME_CSS_FILE=/brand/theme.css` (or, for a line or two, inline in
   `BRAND_THEME_CSS`).

No core code changes; the block lands at the end of `<body>` and overrides both
the library's and the core's tokens. The core's own look is written as exactly
such a block (`globals.css`, the "Theme editor" section; style `nexus`, depth
`soft`, Gerege blue). Only when a user picks an accent under Settings →
Appearance is `data-accent` set, overriding the installation's colour in that
browser; the "This deployment's" option returns to it.

`BRAND_THEME_COLOR` is separate from all of these: it is the hex colour of the
PWA manifest and `<meta name="theme-color">` (the browser toolbar, the installed
app's window). It does not affect UI tokens, so give it a colour close to the
accent. The full list for a distribution is in [Distribution](DISTRIBUTION.md).

---

<a id="release-ба-deploy"></a>

## Release and deploy

The only installation (`nexus.gerege.net`) ships from `main` automatically: once CI for a
push to `main` succeeds, [`deploy-dev.yml`](../.github/workflows/deploy-dev.yml) pulls that
commit's SHA-tagged images from GHCR on the self-hosted core-dev runner and rolls them out.
The host's compose file and secrets live in the
[proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net) repository
(`stack/nexus`). Rules that keep it fast and reliable:

1. **The release goes inside the feature PR.** Do not open a separate `release/vX.Y.Z` PR.
   The feature PR's last commit runs `node scripts/changelog.mjs collect`, bumps
   `PlatformVersion` in `backend/internal/kernel/config/version.go` and adds
   `## [X.Y.Z] - YYYY-MM-DD` to `CHANGELOG.md`. After merging, put the annotated tag
   `backend/vX.Y.Z` on the merge commit (`release.yml` publishes the GitHub release).
   A separate release PR ran CI → main CI → deploy twice and took 40–50 minutes.
2. **Rebase on `main` before merging.** `ci.yml`'s "Already tested" skips Lint, Test and
   Frontend Build (image build only) when the merge commit's tree is identical to the PR
   head that passed CI — merging a stale branch reruns all of CI and adds ~10 minutes.
3. **Batch small fixes into one release.** Do not cut a version per fix.
4. **If a deploy fails, read why; do not just rerun it.** Deploy starts only after CI for a
   push to `main` succeeds; when it fails, read the run's log (it prints
   `docker compose logs`) and fix the cause.
5. After merging, check that the core-dev deploy succeeded:
   `gh run list --workflow deploy-dev.yml --limit 1` must show `success` on the merge
   commit's SHA.

Expected timings: PR CI ~10–12 min, merge to nexus.gerege.net ~3–5 min (when tests are
skipped), ~12 min for a stale branch.

## Documentation and translations

- Mongolian is the primary language. Translations live under `docs/` with the
  `_AR`, `_EN`, `_ES`, `_FR`, `_RU` and `_ZH` suffixes (the README in all six;
  `DEVELOPMENT` and `SECURITY` in `_EN` only). When the Mongolian source changes,
  translations must keep the same structure.
- **Do not use emoji in documentation.** Where an icon is needed, use the
  Flaticon assets in [`assets/icons/`](assets/icons/) and add the source to
  [`ATTRIBUTION.md`](assets/icons/ATTRIBUTION.md).
- See [`README.md`](README.md) for how to add a new translation.
