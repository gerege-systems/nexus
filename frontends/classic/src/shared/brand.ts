import { DEFAULT_EID_PROVIDER, type EIDProvider } from "./eid-provider";

/**
 * The name, the mark and the colour this deployment answers to.
 *
 * `src/shared/api/base.ts` took the deployment's *address* out of the build. This takes
 * its *identity* out, and the argument is the same one a step further: an image
 * that knows its own name is an image one customer owns. Level 1 of the
 * ecosystem strategy — one image, a different `.env`, a hundred deployments —
 * is only true when both are read at run time.
 *
 * Read from the process environment rather than from `NEXT_PUBLIC_*`, because a
 * NEXT_PUBLIC value is substituted into the bundle by `next build`: it would be
 * the same variable, baked at exactly the moment this file exists to stop
 * baking it. That is why `src/app/layout.tsx` reads it on the server and hands the
 * result down, and why it is dynamic — see the note there.
 *
 * The reading itself lives in `src/shell/brand-env.ts`, apart from the shape and the
 * defaults here, so that a client component naming the product does not drag a
 * `process.env` reader into every browser bundle.
 *
 * `BRAND_NAME` is also read by the API (backend/internal/platform/config), for
 * the two sentences it puts in front of a person. They are two halves of one
 * setting; a deployment that renames only one of them has a sign-in screen and
 * an e-ID prompt that disagree about which product this is.
 *
 * Only the name is expected to be set. The rest exist because a rebrand that
 * changes the word and keeps the blue emblem is not a rebrand, and because the
 * values are all a deployment can supply without a build: an image cannot be
 * given a new logo file after the fact, but it can be pointed at one.
 */
export type Brand = {
  name: string;
  /** What a launcher has room for under an icon. */
  shortName: string;
  description: string;
  /** A few words under the name where the mark and the name stand together (the left menu's foot): what it is for. */
  tagline: string;
  /** Where the mark is served from — a path on this host, or an absolute URL. */
  logoUrl: string;
  /** The browser and launcher chrome colour, as a CSS hex colour. */
  themeColor: string;
  /**
   * What BrandAccent paints a landing or an app screen in: BRAND_THEME_COLOR
   * when set; "" when the deployment pasted a theme (BRAND_THEME_CSS*) and no
   * colour, so the theme's own accent stands; else the default's.
   */
  accentColor: string;
  /**
   * The icon a launcher, a tab and a home screen use — the tab favicon, the
   * Apple touch icon and the manifest's own entry, all from one address.
   *
   * A separate value from the logo because they are different pictures doing
   * different jobs: the logo sits in a header beside a name, at 36 pixels, on
   * the page's own background; the icon stands alone at 512 on somebody's home
   * screen and needs its own ground under it. A deployment that has only one
   * image can point both here.
   *
   * Empty means the icons this image was built with — which is the honest
   * default: an icon set is files, and a deployment that has not supplied one
   * has not got one.
   */
  iconUrl: string;
  /**
   * The same icon drawn for a launcher that crops it — Android's adaptive
   * icons, which cut a circle or a squircle out of whatever they are given.
   *
   * Separate and optional because a maskable icon is not a resize: the artwork
   * has to bleed to the edge and keep everything that matters inside a safe
   * zone, so declaring an ordinary square icon maskable gets its corners cut
   * off. Unset means no maskable entry is published at all, and the launcher
   * masks the ordinary one itself — which is the same picture, and visibly
   * cropped rather than silently wrong.
   */
  maskableIconUrl: string;
  /**
   * Where this deployment's manual lives — the landing page's last menu item.
   *
   * A full URL rather than a route because the documentation is not part of
   * this application: it ships on its own schedule and a reader following it
   * is leaving the product. Which is exactly why it belongs to the
   * deployment: a distribution with its own name, its own modules and its own
   * screens has its own manual, and sending its readers to the platform's is
   * sending them to a book about a different product.
   *
   * Empty by default, and empty means no menu item at all. The default used
   * to be the platform's private repository: every deployment that had not
   * written a manual sent its public visitors, from the front door, to a
   * GitHub page that answers 404 to anyone outside the organisation. A link
   * that leads to a login wall is worse than no link.
   */
  docsUrl: string;
  /** The deployment's video channel (BRAND_YOUTUBE_URL); no footer link when empty. */
  youtubeUrl: string;
  /**
   * The deployment serves both frontends, modern and classic, on one host (UI_SWITCH=true): the edge sends a
   * browser to the one its `nexus_ui` cookie names, and «Харагдах байдал» offers the choice. False: no choice shown.
   */
  uiSwitch: boolean;
  /**
   * The identity service citizens sign in through — Gerege ID or e-ID Mongolia.
   * It travels with the brand because it is the same kind of fact: something
   * the deployment answers to, read at run time, that every screen naming it
   * has to agree on. See src/shared/eid-provider.ts.
   */
  eid: EIDProvider;
  /**
   * Which of e-ID's three sign-in buttons the deployment draws (`EID_BUTTON`):
   * "primary" — blue, the wordmark in white, «Нэвтрэх» →; "secondary" (the
   * default) — white, the wordmark in blue, «Mongolia»; "small" — dark blue,
   * the wordmark in white, «Нэвтрэх», 44px. The sign-in pages'
   * widget only (public/eid-login.js); the headers always draw the blue one.
   */
  eidButton: EIDButton;
  /**
   * Where a signed-in person is sent: after signing in, and from the landing
   * page's "open" buttons (`BRAND_HOME_PATH`). A same-origin path.
   *
   * Empty keeps the platform's own answers — the profile after signing in,
   * the App Store from the landing page. A deployment that is one app, or one
   * host of several sharing a backend, names that app's screen instead.
   */
  homeUrl: string;
  /**
   * The distribution's own tab on a phone, beside «Харилцагчид» (`BRAND_PHONE_TAB_PATH`, `_LABEL`, `_ICON`):
   * contract.mn's «Гэрээ». A same-origin path, a word (`brand.phone_tab` in the copy file per language) and a
   * menu icon's name (shell/icons). No path, no tab.
   */
  phoneTab: { href: string; label: string; icon: string };
};

export type EIDButton = "primary" | "secondary" | "small";

export const DEFAULT_BRAND: Brand = {
  name: "Gerege Nexus",
  shortName: "Nexus",
  description: "Gerege Eco System-ийн хаалттай суурь платформ. Зөвхөн эрх олгосон байгууллага, хэрэглэгчид зориулсан нэгдсэн үйлчилгээ.",
  tagline: "Платформ · Апп · Үйлчилгээ",
  logoUrl: "/brand.webp",
  themeColor: "#1869eb",
  accentColor: "#1869eb",
  // The icons that ship in the image. See app/manifest.ts for why the maskable
  // one is separate artwork rather than the same file relabelled.
  iconUrl: "",
  maskableIconUrl: "",
  docsUrl: "",
  youtubeUrl: "",
  uiSwitch: false,
  eid: DEFAULT_EID_PROVIDER,
  eidButton: "secondary",
  homeUrl: "",
  phoneTab: { href: "", label: "", icon: "" },
};

/**
 * The copy keys a deployment writes its own name under, per language.
 *
 * `BRAND_NAME` is one string, and a deployment whose name is Mongolian showed
 * that Mongolian name to an English reader — the header said one thing and
 * every sentence around it said another. The name is prose like the rest of a
 * deployment's wording, so it is written where the rest of it is written:
 * `BRAND_COPY_FILE`, matched per locale. Unwritten languages keep the
 * environment's value, which is the honest state for a name nobody translated.
 */
export const BRAND_COPY_KEYS = {
  name: "brand.name",
  shortName: "brand.short_name",
  description: "brand.description",
  tagline: "brand.tagline",
  phoneTab: "brand.phone_tab",
} as const;

/**
 * The brand as one language sees it.
 *
 * Everything except the three words is the same in every language: a logo, a
 * colour and an address do not translate.
 */
export function localizedBrand(brand: Brand, copy: Record<string, Partial<Record<string, string>>>, locale: string): Brand {
  const pick = (key: string, fallback: string) => copy[key]?.[locale]?.trim() || fallback;
  return {
    ...brand,
    name: pick(BRAND_COPY_KEYS.name, brand.name),
    shortName: pick(BRAND_COPY_KEYS.shortName, brand.shortName),
    description: pick(BRAND_COPY_KEYS.description, brand.description),
    tagline: pick(BRAND_COPY_KEYS.tagline, brand.tagline),
    phoneTab: { ...brand.phoneTab, label: pick(BRAND_COPY_KEYS.phoneTab, brand.phoneTab.label) },
  };
}

/**
 * The name as a person says it in a sentence: «send it to Nexus».
 *
 * Not `shortName`, because that is a launcher's word and falls back to the
 * whole name: a deployment that sets `BRAND_NAME="Gerege Nexus"` and no short
 * name is still the default brand, and nobody says «send it to Gerege Nexus».
 * So the default brand is spoken by its own short form whatever the launcher
 * was given, and a deployment under another name by its short name. The API
 * makes the same split for the MCP tool's description
 * (backend/internal/platform/config/brand.go, BrandShortName).
 */
export function spokenName(brand: Brand): string {
  return brand.name === DEFAULT_BRAND.name ? DEFAULT_BRAND.shortName : brand.shortName;
}
