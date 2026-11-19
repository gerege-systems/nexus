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

Keys are the ones in `frontends/classic/src/shared/i18n/`. Overrides are matched per key and
per language, so writing English overrides English and leaves every other
language reading as it did. `{brand}` and `{eid}` still work inside an override.

The front page reads its words from these keys, each section its own (the
default is the design's own text):

| Section (`LANDING_SECTIONS`) | Keys |
|---|---|
| `hero` | `website.hero.proof_title` (the line above the headline), `title_1`, `title_2` (the headline's two lines), `lede`, `chip_1`…`chip_5` (empty hides one); `website.view.hero_*` as older pages wrote it |
| `services` | `website.service.*` — a card per `SERVICE_URL_*` |
| `capabilities` | `website.view.features_*`, `website.feature.{instant,sso,passwordless,channels}_{title,body}` |
| `showcase` | `website.showcase.*`, beside the screenshots |
| `technology` | `website.tech.*`, `website.how.step{1,2,3}_*` |
| `architecture` | `website.arch.*` |
| `platform` | `website.depth.*` |
| `trust` | `website.view.trust_*`, `website.trust.*` |
| `cta` | `website.cta.eyebrow`, `title`, `title_2` (kept only under the default `title`), `lede` |
| menu, footer | `website.menu.*`, `website.message.footer_note` |
| `/login` | `auth.frame.eyebrow`, `title_1`, `title_2`, `lede`, `trust_*` |

A line written as an empty string is left out.

Read once at startup: a change takes effect when the container restarts, the
same moment `BRAND_NAME` would.

## Pictures

Pictures and fonts in this directory are served by the shell at `/brand/…`
(`frontends/classic/src/app/(public)/brand/[...path]/route.ts`): `.avif .webp .png .jpg .gif .ico
.svg .woff2 .woff`, nothing hidden, nothing outside the directory. `copy.json`
and `media.json` are never served. So `BRAND_LOGO_URL=/brand/logo.svg` works
without a host of its own.

The landing page's pictures are named in `landing/media.json`
(`LANDING_MEDIA_FILE`, which compose defaults to `/brand/landing/media.json`):

```json
{
  "hero": {
    "src": "/brand/landing/hero-1280.webp", "width": 1280, "height": 1455,
    "srcset": "/brand/landing/hero-640.webp 640w, /brand/landing/hero-1280.webp 1280w",
    "avif": "/brand/landing/hero-640.avif 640w, /brand/landing/hero-1280.avif 1280w",
    "focusX": 38
  },
  "showcase": [{ "src": "…", "width": 800, "height": 1739 }],
  "features": [null, { "src": "…", "width": 800, "height": 1739 }],
  "cta": { "src": "…", "width": 2400, "height": 1018 }
}
```

| slot | what | without it |
|---|---|---|
| `hero` | the picture under the headline — a phone, with the deployment's own screen on it; transparent background so it works in dark mode | no picture: the page draws the platform's request path |
| `showcase` | up to three phone screenshots | the section is not drawn |
| `features` | one picture per capability card, by position; the second card frames its picture as a phone | the card's icon |
| `cta` | a backdrop behind the closing band, shaded on the side the words sit | a gradient from the accent |

Every picture needs `src`, `width` and `height` (the box is reserved before the
bytes arrive). `srcset`/`avif` are optional width sets; `focusX` (0–100) says
where the subject sits across the hero so it is centred under the headline.
Addresses are paths on this host or `http(s)://` URLs, nothing else. A bad slot
is dropped with a warning and falls back; a broken file changes nothing.

Screenshots should be real ones of the deployment's product — the page is a
claim about it. Alternative text lives in copy (`website.media.*`), so it is
translated like every other line.

## Normal state

Empty. Most deployments differ by name and logo alone, and those are
environment variables — see `.env.example`.
