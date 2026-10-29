<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Where a page goes in `app/`

Folders in parentheses are route groups: they sort the tree and never appear in the URL.

| Group | What | Examples |
|---|---|---|
| `(account)` | the person's own pages | `/account/…` |
| `(apps)` | the App Store and every app's screens | `/apps`, `/apps/<app>/…` |
| `(organisation)` | an organisation's own settings, reports and home | `/settings`, `/reports`, `/organisation/dashboard` |
| `(console)` | platform console apps on hosts of their own | `/monitoring`, `/dwh`, `/backups` |
| `(auth)` | signing in, an operator's handover | `/login`, `/oauth`, `/auth/…`, `/impersonate` |
| `(public)` | readable without signing in | `/docs`, `/pay`, `/join`, `/trust` |
| `(lines)` | screens a host rewrites to | `/edge/…`, `/embed`, `/kiosk` |

`cp/` (platform console) and `dev/` (developers) stay at the top. A page that only
redirects is not a page: add it to `redirects()` in `next.config.ts`.
