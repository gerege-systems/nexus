/**
 * Which sections the front page is built from, and in what order — the
 * deployment's own (LANDING_SECTIONS), as it was before the 2026-11 design.
 *
 * The default is the design's own page: the platform, what runs around it, who
 * it is for, where to read on, what the code counts, the questions left and
 * the way in. A distribution names a shorter argument in its own words — the
 * sections that read `website.*` copy (brand/copy.json): capabilities,
 * showcase, technology, trust, architecture, platform. A name this page does
 * not know is ignored with a warning, as it always was.
 */
export const SITE_SECTIONS = [
  "hero",
  "flow",
  "services",
  "audiences",
  "explore",
  "capabilities",
  "showcase",
  "technology",
  "architecture",
  "platform",
  "trust",
  "proof",
  "faq",
  "cta",
] as const;

export type SiteSection = (typeof SITE_SECTIONS)[number];

export const DEFAULT_SITE_SECTIONS: SiteSection[] = ["hero", "flow", "services", "audiences", "explore", "proof", "faq", "cta"];

/** The sections LANDING_SECTIONS names, in its order; the default when it names none this page knows. */
export function landingSectionsFromEnv(env: NodeJS.ProcessEnv = process.env): SiteSection[] {
  const raw = (env.LANDING_SECTIONS ?? "").trim();
  if (!raw) return [...DEFAULT_SITE_SECTIONS];
  const known: readonly string[] = SITE_SECTIONS;
  const chosen: SiteSection[] = [];
  for (const name of raw.split(/[\s,]+/).filter(Boolean)) {
    const section = name.toLowerCase();
    if (!known.includes(section)) {
      console.warn(`LANDING_SECTIONS: "${name}" is not a landing section; ignored`);
      continue;
    }
    // Listed twice would draw it twice, with one id on two sections.
    if (!chosen.includes(section as SiteSection)) chosen.push(section as SiteSection);
  }
  return chosen.length > 0 ? chosen : [...DEFAULT_SITE_SECTIONS];
}

/**
 * Whether the platform's own pages (architecture, security, the console…) are
 * in the menu: they tell this platform's story, so only a deployment that kept
 * the default page has them. One that names its sections makes its own case.
 */
export function sitePagesFromEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  return !(env.LANDING_SECTIONS ?? "").trim();
}

/** A store deployment's catalogue: the whole page ("top") or under the hero ("below"). */
export function storefrontPlacementFromEnv(env: NodeJS.ProcessEnv = process.env): "top" | "below" {
  return (env.LANDING_STOREFRONT ?? "").trim().toLowerCase() === "below" ? "below" : "top";
}
