<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Where a page goes in `src/app/`

Folders in parentheses are route groups: they sort the tree and never appear in the URL.

| Group            | What                                                                         | Examples                                           |
| ---------------- | ---------------------------------------------------------------------------- | -------------------------------------------------- |
| `(account)`      | the person's own pages                                                       | `/account/…`                                       |
| `(apps)`         | the App Store and every app's screens                                        | `/apps`, `/apps/<app>/…`                           |
| `(organisation)` | an organisation's own settings, reports and home                             | `/settings`, `/reports`, `/organisation/dashboard` |
| `(work)`         | «Work», the assistant's dashboard, in its own frame (`shell/work-shell.tsx`) | `/work`                                            |
| `(board)`        | the deployment's own dashboard («Easy» mode), in the board's frame           | `/board`, `/board/org`, `/board/settings`          |
| `(console)`      | platform console apps on hosts of their own                                  | `/monitoring`, `/dwh`, `/backups`                  |
| `(auth)`         | signing in, an operator's handover                                           | `/login`, `/oauth`, `/auth/…`, `/impersonate`      |
| `(public)`       | readable without signing in                                                  | `/docs`, `/join`, `/about`                         |
| `(lines)`        | screens a host rewrites to                                                   | `/edge/…`, `/embed`, `/kiosk`                      |

`cp/` (platform console) and `dev/` (developers) stay at the top. A page that only
redirects is not a page: add it to `redirects()` in `next.config.ts`.

## Where code goes in `src/`

| Folder                  | What                                                                                                                                | May import                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/app/`              | routes: `page.tsx`, `layout.tsx`, `route.ts`, and a route's own small parts                                                         | anything                                                                                              |
| `src/portals/<portal>/` | `me` (a person's), `org` (an organisation's), `admin` (the operator's console): each portal's screens, by area (`portals/me/home/`) | `shared/`, `shell/`, any feature; another portal only where `tests/structure-allowlist.json` lists it |
| `src/features/<name>/`  | a capability more than one portal uses: its screens, components, `api.ts` (or `api/<x>.ts`) and helpers                             | `shared/`, `shell/`; another feature, or a portal, only where listed                                  |
| `src/shell/`            | the frame: layout, menus, user menu, notifications, theme, icons, permissions                                                       | `shared/`; a feature's or a portal's panel only where listed                                          |
| `src/shared/`           | what two or more of the above use: the API client, i18n, hooks, motion kit, brand, small helpers                                    | nothing above it                                                                                      |

A file's home follows who imports it: one portal → that portal; one feature →
that feature; two or more portals, or the shell and a feature → `shared/`
([Three portals](../../docs/PORTALS.md)). `proxy.ts` and the `instrumentation`
files sit in `src/`, where Next looks for them.

**Adding a screen:** put it under the portal it belongs to (`src/portals/<portal>/<area>/`);
a capability that more than one portal draws goes in `src/features/<name>/`, its API
client in `api.ts` there. Import it from the route's `page.tsx`.

**Rules a test holds** (`tests/structure.test.mjs`): the layering above; no file
over 500 lines and no `page.tsx` over 30 unless listed (a listed file may not
grow, and leaves the list once it shrinks); file names kebab-case (Next's
reserved names, route groups, `[segments]` and URL folders under `src/app` aside;
`src/shared/i18n` until plan 4).

**Moving files:** `node scripts/move-files.mjs <map.json>` moves them with `git mv`
and rewrites every import, `vi.mock`, dynamic `import()` and CSS `@import`/`@source`
that points at them. A path held in a plain string (`readFileSync`, a checker
script's root) is not an import: grep for it.

**Formatting:** Prettier (`npm run format`); CI runs `npm run format:check`.
