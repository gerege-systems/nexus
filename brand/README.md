# Deployment copy and pictures

This directory is mounted into the frontend container at `/brand`, read-only.

## Copy

A deployment that says something different from the rest — a different
positioning, not a different name — puts a `copy.json` here and points
`BRAND_COPY_FILE=/brand/copy.json` at it:

```json
{
  "website.hero.title_1": { "mn": "…", "en": "…" },
  "website.hero.title_2": { "mn": "…", "en": "…" },
  "website.message.footer_note": { "en": "…" }
}
```

Keys are the ones in `frontend/src/shared/i18n/`. Overrides are matched per key and
per language, so writing English overrides English and leaves every other
language reading as it did. `{brand}` and `{eid}` still work inside an override.

Read once at startup: a change takes effect when the container restarts, the
same moment `BRAND_NAME` would.

## Pictures

Pictures and fonts in this directory are served by the shell at `/brand/…`
(`frontend/src/app/(public)/brand/[...path]/route.ts`): `.avif .webp .png .jpg .gif .ico
.svg .woff2 .woff`, nothing hidden, nothing outside the directory. `copy.json`
is never served. So `BRAND_LOGO_URL=/brand/logo.svg` works
without a host of its own.

## Normal state

Empty. Most deployments differ by name and logo alone, and those are
environment variables — see `.env.example`.
