import type { TranslationKey } from "./i18n";

/**
 * Which sections the landing page is built from, and in what order.
 *
 * The page makes an argument, and not every deployment is making the same one.
 * A single sign-on provider has no catalogue of business applications to show;
 * a platform deployment that runs none of the commercial modules should not
 * advertise nine of them. Saying so used to mean forking the frontend — the
 * same fork `src/shared/brand-copy.ts` exists to prevent, on the same reasoning. That
 * file gave a deployment's *words* a home in configuration; this gives its
 * page *shape* one, because rewriting a section's prose does not help when the
 * honest answer is that the section does not apply.
 *
 * The default is every section in the order this page has always rendered
 * them, so a deployment that names nothing sees exactly what it saw before.
 */
export const LANDING_SECTIONS = [
  "hero",
  "architecture",
  // Директ хаягуудын картууд. Аргумент дуусаад, юу ажиллаж байгааг нэрлэх
  // ээлж ирэх газарт: энэ суулгац дээр ЮУ АЖИЛЛАЖ БАЙГААГ эхлээд нэрлэнэ.
  "services",
  // Каталог нь түүний дараа: ажиллаж байгаа зүйлсээ харсан хүнд «үүн дээр
  // юу нэмэгдэж болох вэ» гэдэг нь дараагийн асуулт болдог. Урьд нь энэ
  // хоёр эсрэг дарааллаар байсан бөгөөд каталог нь юуны тухай яриа болохыг
  // хараахан ойлгоогүй хүнд эхэлж тулгардаг байв.
  "applications",
  "platform",
  "trust",
  "capabilities",
  // Аппын дэлгэцүүд — суулгац өөрийн бодит зургаа (LANDING_MEDIA_FILE)
  // өгсөн үед л зурагдана. Зураггүй бол юу ч гаргахгүй: өөр бүтээгдэхүүний
  // дэлгэцийг энэ суулгацын нүүрэнд тавих нь худал зар болно.
  "showcase",
  // Гурван картын мөр — Nexus → eID → OIDC. Тэр нь аргумент биш, дүгнэлт:
  // бүх зүйлийг уншсаны дараа нэг мөрөнд эргэн харуулна. Тиймээс footer-ийн
  // яг дээр, хамгийн сүүлд.
  "technology",
  // The 2026-10 detail design's own sections, in its order (see
  // DEFAULT_LANDING_SECTIONS).
  "audiences",
  "identity",
  "isolation",
  "security",
  "core",
  "signing",
  "surfaces",
  "operator",
  "reliability",
  "developers",
  "proof",
  // Түгээмэл асуулт: уншигчийн үлдсэн асуултад хариулна.
  "faq",
  // Хаалтын урилга: бүх аргументыг уншсан хүнд дараагийн алхмыг нэг товчоор
  // өгнө. Footer-ийн яг дээр — өөр юу ч түүний дараа ирэхгүй.
  "cta",
] as const;

export type LandingSection = (typeof LANDING_SECTIONS)[number];

/**
 * The page a deployment that names nothing gets: one long page, in the order
 * the 2026-10 "detail" design reads — what it is and what runs around it, who
 * it is for, how people get in, how organisations are kept apart, what can be
 * installed and what comes with the core, how it signs, where else it runs,
 * who operates it and how it stays up, how to build on it, what the code
 * counts, the questions left, and the way in.
 *
 * The other sections are still there for a deployment that lists them.
 */
export const DEFAULT_LANDING_SECTIONS: LandingSection[] = [
  "hero",
  "services",
  "audiences",
  "identity",
  "isolation",
  "security",
  "applications",
  "core",
  "signing",
  "surfaces",
  "operator",
  "reliability",
  "developers",
  "proof",
  "faq",
  "cta",
];

/**
 * The sections the header jumps to on the home page itself, by their `id`
 * (the section's own name). Checked before SECTION_LINKS: a section named
 * here is drawn on the home page even when it also has a page of its own.
 */
export const HOME_MENU: Partial<Record<LandingSection, TranslationKey>> = {
  services: "website.menu.services",
  identity: "website.menu.identity",
  security: "website.menu.trust",
  applications: "website.menu.applications",
  operator: "website.menu.console",
  developers: "website.menu.developers",
};

/** Where a menu item for `section` goes, or nothing when it has no item. */
export function menuHref(section: LandingSection): { href: string; label: TranslationKey } | undefined {
  const here = HOME_MENU[section];
  if (here) return { href: `/#${section}`, label: here };
  const link = SECTION_LINKS[section];
  return link ? { href: `/${link.anchor}`, label: link.label } : undefined;
}

/**
 * The anchor a section owns, and the word the menu uses for it.
 *
 * Kept here rather than in the header so that the menu cannot disagree with
 * the page: a deployment that drops `applications` drops its menu item with
 * it, instead of leaving a link that scrolls nowhere. `hero` is absent because
 * it is the top of the page — the brand mark already goes there.
 *
 * A section may also render without a menu item, which is why this is partial:
 * `applications`, `technology` and `capabilities` are read on the way down the
 * page rather than jumped to, and a seven-item menu was crowding out the two
 * controls a visitor actually came for. Their labels stay in the translations
 * (`website.menu.applications`, `.technology`, `.identity`) for a deployment
 * that wants them linked again.
 */
export const SECTION_LINKS: Partial<
  Record<LandingSection, { anchor: string; label: TranslationKey }>
> = {
  architecture: { anchor: "architecture", label: "website.menu.architecture" },
  platform: { anchor: "platform", label: "website.menu.platform" },
  trust: { anchor: "trust", label: "website.menu.trust" },
};

/**
 * Where the hero's "see what it does" button goes: the first section below it
 * that can be linked to.
 *
 * Written out rather than hard-coded as `#architecture`, because a deployment
 * that drops the architecture section would otherwise be left with a button
 * that scrolls nowhere — the same failure the menu avoids, on the one control
 * a visitor is most likely to press. Nothing below the hero means nothing to
 * point at, and the button is not drawn.
 */
export function firstLinkedSection(sections: LandingSection[]): string | undefined {
  for (const section of sections) {
    const link = SECTION_LINKS[section];
    if (link) return link.anchor;
  }
  return undefined;
}

/**
 * Reads the section list from the environment.
 *
 *   LANDING_SECTIONS="hero trust technology capabilities"
 *
 * Comma or whitespace separated, and the order given is the order rendered —
 * a deployment that wants its security section first says so by putting it
 * first, rather than by asking for a second variable.
 *
 * An unknown name is dropped with a warning rather than refused: the landing
 * page is the one screen a visitor sees before signing in, and a typo in a
 * deployment file should cost that deployment a section, not its front door.
 * By the same reasoning a list of nothing but typos falls back to the full
 * page — an operator who wrote `LANDING_SECTIONS=heroo` wanted a hero, not a
 * blank sheet.
 */
export function landingSectionsFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): LandingSection[] {
  const raw = (env.LANDING_SECTIONS ?? "").trim();
  if (!raw) return [...DEFAULT_LANDING_SECTIONS];

  const known: readonly string[] = LANDING_SECTIONS;
  const chosen: LandingSection[] = [];
  for (const name of raw.split(/[\s,]+/).filter(Boolean)) {
    const section = name.toLowerCase();
    if (!known.includes(section)) {
      console.warn(`LANDING_SECTIONS: "${name}" is not a landing section; ignored`);
      continue;
    }
    // Listing a section twice would render it twice, duplicating an id.
    if (!chosen.includes(section as LandingSection)) chosen.push(section as LandingSection);
  }
  return chosen.length > 0 ? chosen : [...DEFAULT_LANDING_SECTIONS];
}

/**
 * Where a store deployment puts its catalogue (`LANDING_STOREFRONT`).
 *
 * Empty — every store before this existed — is "top": the catalogue *is* the
 * front page, with a hero of its own. "below" keeps the platform's front page
 * and lays the catalogue under its hero, for a store whose visitors also come
 * to sign in. Anything else is read as the default, for the reason a typo in
 * `LANDING_SECTIONS` costs a section and not the front door.
 */
export function storefrontPlacementFromEnv(env: NodeJS.ProcessEnv = process.env): "top" | "below" {
  return (env.LANDING_STOREFRONT ?? "").trim().toLowerCase() === "below" ? "below" : "top";
}

/**
 * The section a menu item's address names, or nothing.
 *
 * The anchor doubles as the slug: `SECTION_LINKS` already holds the one word
 * the menu, the URL and the section's own `id` all use, so a section page is
 * reachable at exactly the address the menu was scrolling to before it became
 * a page — every link ever shared keeps working.
 *
 * Read against the deployment's own list rather than every section there is:
 * a deployment that dropped a section should answer 404 for it, not render a
 * page it decided not to have.
 */
export function sectionByAnchor(
  sections: LandingSection[],
  anchor: string,
): LandingSection | undefined {
  return sections.find((section) => SECTION_LINKS[section]?.anchor === anchor);
}

/**
 * The addresses the menu points at, as paths.
 *
 * Every linked section there is, not the deployment's own list: a deployment
 * that dropped one answers 404 for it, and a 404 must not be mistaken for a
 * screen that wants a session (src/shell/layout.tsx reads this to know the
 * page is public) or handed to the signed-in shell.
 */
export const SECTION_PATHS: string[] = LANDING_SECTIONS.flatMap((section) => {
  const link = SECTION_LINKS[section];
  return link ? [`/${link.anchor}`] : [];
});

/**
 * The event the header's "Get started" dispatches on `window` before it
 * follows its link to /login.
 *
 * The hero owns the sign-in card (it knows whether this deployment signs
 * people in itself, and whether the visitor already has), so it listens, opens
 * the card and cancels the event; a cancelled event tells the header not to
 * navigate. Nobody listening — a section page, a federated deployment, a
 * signed-in visitor — and the link is just a link. An event rather than shared
 * state because the two components sit in different parts of the page and
 * neither should have to be rendered for the other to work.
 */
export const START_EVENT = "landing:start";
