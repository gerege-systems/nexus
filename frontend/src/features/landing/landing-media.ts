/**
 * The pictures the landing page shows, and where a deployment says which.
 *
 * `BRAND_COPY_FILE` gave a deployment's *words* a home in configuration and
 * `LANDING_SECTIONS` its page *shape*; this is the third leg, for the same
 * reason. A landing page that shows a phone is showing a product, and the
 * product in the picture has to be the deployment's own: a screenshot of one
 * distribution's wallet on another distribution's front door is the image
 * equivalent of a headline naming somebody else. So the image is a setting,
 * read at run time like the name, and an image carries no screenshot of any
 * one deployment.
 *
 * What a deployment writes is a small JSON file beside its copy.json — the
 * `brand/` directory it already mounts read-only, served by the shell at
 * `/brand/…` (app/brand/[...path]/route.ts):
 *
 *   LANDING_MEDIA_FILE=/brand/landing/media.json
 *
 *   {
 *     "hero": {
 *       "src": "/brand/landing/hero-1280.webp", "width": 1280, "height": 1454,
 *       "srcset": "/brand/landing/hero-640.webp 640w, /brand/landing/hero-1280.webp 1280w",
 *       "avif":   "/brand/landing/hero-640.avif 640w, /brand/landing/hero-1280.avif 1280w",
 *       "focusX": 38
 *     },
 *     "showcase": [ { "src": …, "width": …, "height": … }, … ],
 *     "features": [ null, { "src": … }, … ],
 *     "cta": { "src": … }
 *   }
 *
 * Words are not in it. Every picture's alternative text is a translation key
 * (`website.media.*`), so it is written where the rest of a deployment's
 * wording is written, in seven languages, and copy.json overrides it — a
 * second place for prose would be a second place for it to go stale.
 *
 * Every slot is optional. A slot nobody filled falls back to what this image
 * ships with (`DEFAULT_LANDING_MEDIA`): a hero drawn from the platform's own
 * screens, and nothing at all for the rest, because a section that would show
 * a deployment's product has nothing honest to show for a deployment that did
 * not supply one — `showcase` is not drawn without pictures, and the cards and
 * the closing band keep their icons and gradient.
 */

/** One picture: a fallback address, its intrinsic size, and optional sets. */
export type LandingImage = {
  /** The address an old browser loads, and the one `<img src>` names. */
  src: string;
  /** Intrinsic size, so the box is reserved before the bytes arrive (CLS). */
  width: number;
  height: number;
  /** `srcset` of the same format as `src` — `url 640w, url 1280w`. */
  srcset?: string;
  /** The same set as AVIF, offered first through `<picture>`. */
  avif?: string;
  /**
   * Where the subject sits across the picture, 0–100 (default 50). The hero
   * nudges its picture so this point, not the picture's middle, lands under
   * the headline: a phone held in a right hand sits left of centre.
   */
  focusX?: number;
};

export type LandingMedia = {
  hero: LandingImage | null;
  /** Up to three phone screens for the showcase section, left to right. */
  showcase: LandingImage[];
  /** One optional picture per capability card, by position. */
  features: (LandingImage | null)[];
  /** A decorative backdrop for the closing call to action. */
  cta: LandingImage | null;
};

/**
 * What the image ships with: the hero only. Its phone shows the platform's own
 * web shell, captured from this repository's screens against stubbed data, so
 * no deployment's product is pictured on another's page.
 */
export const DEFAULT_LANDING_MEDIA: LandingMedia = {
  hero: {
    src: "/landing/hero-1280.webp",
    width: 1280,
    height: 1455,
    srcset: "/landing/hero-640.webp 640w, /landing/hero-960.webp 960w, /landing/hero-1280.webp 1280w",
    avif: "/landing/hero-640.avif 640w, /landing/hero-960.avif 960w, /landing/hero-1280.avif 1280w",
    focusX: 38,
  },
  showcase: [],
  features: [],
  cta: null,
};

const MAX_SHOWCASE = 3;
const MAX_FEATURES = 4;

/**
 * An image address, or nothing — the rule src/shell/brand-env.ts applies to a logo,
 * for the same reason: the value is written into `src`, so its shape is named
 * rather than trusted. A path on this host or an absolute http(s) URL.
 */
export function imageURL(value: unknown): string {
  if (typeof value !== "string") return "";
  const raw = value.trim();
  if (!raw || /\s/.test(raw)) return "";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  if (/^https?:\/\/\S+$/i.test(raw)) return raw;
  return "";
}

/**
 * A `srcset`, kept only if every candidate in it is an address `imageURL`
 * accepts followed by a width descriptor. Half a srcset is worse than none: a
 * browser that picks the one bad candidate shows a broken image, so one bad
 * entry drops the whole set and the picture falls back to `src`.
 */
export function srcSet(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const candidates = value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const kept: string[] = [];
  for (const candidate of candidates) {
    const [url, descriptor, ...rest] = candidate.split(/\s+/);
    if (rest.length > 0 || !imageURL(url) || !/^\d{1,5}w$/.test(descriptor ?? "")) return undefined;
    kept.push(`${url} ${descriptor}`);
  }
  return kept.length > 0 ? kept.join(", ") : undefined;
}

function dimension(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 10000 ? value : 0;
}

/** One picture from untrusted JSON, or null with a warning saying why. */
export function landingImage(value: unknown, where: string): LandingImage | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) {
    console.warn(`landing media: "${where}" is not an object; ignored`);
    return null;
  }
  const src = imageURL(value.src);
  const width = dimension(value.width);
  const height = dimension(value.height);
  // Without its size a picture cannot reserve its box, and the page jumps as
  // it loads — on the one screen a visitor judges the product by.
  if (!src || !width || !height) {
    console.warn(`landing media: "${where}" needs a src (a path or http(s) URL), a width and a height; ignored`);
    return null;
  }
  const image: LandingImage = { src, width, height };
  const set = srcSet(value.srcset);
  if (set) image.srcset = set;
  const avif = srcSet(value.avif);
  if (avif) image.avif = avif;
  if (typeof value.focusX === "number" && value.focusX >= 0 && value.focusX <= 100) image.focusX = value.focusX;
  return image;
}

/**
 * Untrusted JSON to media, slot by slot. A bad slot costs that slot — it falls
 * back to the default — and never the page, the bargain `brandCopy` makes.
 */
export function parseLandingMedia(raw: unknown): LandingMedia {
  if (!isRecord(raw)) {
    if (raw !== undefined) console.warn("landing media must be a JSON object; the defaults are used");
    return DEFAULT_LANDING_MEDIA;
  }
  const list = (value: unknown, where: string, max: number) =>
    Array.isArray(value) ? value.slice(0, max).map((item, index) => landingImage(item, `${where}[${index}]`)) : [];

  return {
    hero: landingImage(raw.hero, "hero") ?? DEFAULT_LANDING_MEDIA.hero,
    showcase: list(raw.showcase, "showcase", MAX_SHOWCASE).filter((image): image is LandingImage => image !== null),
    features: list(raw.features, "features", MAX_FEATURES),
    cta: landingImage(raw.cta, "cta"),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
