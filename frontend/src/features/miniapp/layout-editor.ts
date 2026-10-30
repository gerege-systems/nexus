/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { DictionaryKey } from "@/shared/i18n";
import { CATEGORIES, type DevApp, type Issue } from "@/features/miniapp/api/miniapp";
import type { Banner, LayoutSection, SectionType, SoonItem } from "@/features/miniapp/api/miniapp-console";

/*
 * The home-screen layout editor's state, as a reducer and plain functions, so
 * a test can hold it to the module's rules (layout.go) without a screen.
 *
 * The section types and limits are the module's: featured and grid name
 * slugs in the order given; category names one category and may pin some of
 * its apps first; categories names category codes. Slugs are checked against
 * published apps when a version is published, not when a draft is saved — so
 * this editor warns about an unpublished slug and still lets the draft keep it.
 *
 * A banner section holds pictures (each opening an app, an https page or
 * nothing); featured, grid and category sections may also hold «soon» tiles —
 * services announced before they are mini apps, which the operator replaces
 * with the real slug once it is published.
 */

type Translate = (key: DictionaryKey, vars?: Record<string, string | number>) => string;

export const MAX_SECTIONS = 30;
export const MAX_SECTION_ITEMS = 24;
export const MAX_TITLE = 80;
export const MAX_NOTE = 500;
export const GRID_COLUMNS = [3, 4, 5] as const;
export const DEFAULT_COLUMNS = 4;
export const MAX_BANNERS = 10;
export const MAX_BANNER_TITLE = 60;
export const MAX_BANNER_SUBTITLE = 100;
export const MAX_SOON = 24;
export const MAX_SOON_TITLE = 40;
export const MAX_ASSET_URL = 500;

const SECTION_ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const SLUG_RE = /^[a-z0-9-]{2,32}$/;
const isCategory = (value: string) => (CATEGORIES as readonly string[]).includes(value);
// A file under the shell's /brand/: plain names only, so no «..», «%2e», backslash or query (the module's brandPathRE).
const BRAND_PATH_RE = /^\/brand(\/[A-Za-z0-9_][A-Za-z0-9._-]*)+$/;
const BLANK_OR_CONTROL_RE = /[\s\u0000-\u001f\u007f-\u009f]/;

/** An absolute https address on a named host, without userinfo (the module's httpsURLOK). */
export function isHttpsUrl(value: string): boolean {
  if (value.length > MAX_ASSET_URL || !value.startsWith("https://") || value.includes("\\") || BLANK_OR_CONTROL_RE.test(value))
    return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname !== "" && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}

/** Where a banner's picture or a soon tile's icon may come from: https, or a /brand/ path (the module's assetURLOK). */
export function isAssetUrl(value: string): boolean {
  if (value.startsWith("/")) return value.length <= MAX_ASSET_URL && BRAND_PATH_RE.test(value);
  return isHttpsUrl(value);
}

/** The lists inside a section that are edited item by item. */
export type SubList = "banners" | "soon";
/** Where a banner leads: one of its two fields, or neither. */
export type BannerLink = "none" | "app" | "url";

export type LayoutAction =
  | { type: "replace"; sections: LayoutSection[] }
  | { type: "add"; sectionType: SectionType }
  | { type: "remove"; index: number }
  | { type: "move"; index: number; delta: -1 | 1 }
  | { type: "patch"; index: number; patch: Partial<Omit<LayoutSection, "type" | "items">> }
  | { type: "addItem"; index: number; value: string }
  | { type: "removeItem"; index: number; item: number }
  | { type: "moveItem"; index: number; item: number; delta: -1 | 1 }
  | { type: "addSub"; index: number; list: SubList }
  | { type: "removeSub"; index: number; list: SubList; item: number }
  | { type: "moveSub"; index: number; list: SubList; item: number; delta: -1 | 1 }
  | { type: "patchBanner"; index: number; item: number; patch: Partial<Banner> }
  | { type: "patchSoon"; index: number; item: number; patch: Partial<SoonItem> }
  | { type: "bannerLink"; index: number; item: number; link: BannerLink };

/** `base`, then `base-2`, … — the first not among `taken`. */
function unusedId(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** What a banner leads to, as the editor holds it: a field that is present, even empty, is the choice made. */
export function bannerLink(banner: Banner): BannerLink {
  if (banner.app !== undefined) return "app";
  if (banner.url !== undefined) return "url";
  return "none";
}

/** An id for a new section of `type`, unused among `existing`: `featured`, then `featured-2`, … */
export function newSectionId(type: SectionType, existing: readonly LayoutSection[]): string {
  return unusedId(type, new Set(existing.map((s) => s.id)));
}

/** A new section with the module's defaults; a category section takes the first category no other one uses. */
export function newSection(type: SectionType, existing: readonly LayoutSection[]): LayoutSection {
  const id = newSectionId(type, existing);
  switch (type) {
    case "grid":
      return { id, type, title: "", items: [], columns: DEFAULT_COLUMNS };
    case "category": {
      const used = new Set(existing.filter((s) => s.type === "category").map((s) => s.category));
      return { id, type, title: "", items: [], category: CATEGORIES.find((c) => !used.has(c)) ?? CATEGORIES[0], limit: 0 };
    }
    case "categories":
      return { id, type, title: "", items: [...CATEGORIES] };
    case "banner":
      return { id, type, title: "", banners: [{ id: "banner", image_url: "" }] };
    default:
      return { id, type, title: "", items: [] };
  }
}

function move<T>(list: readonly T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return [...list];
  const out = [...list];
  [out[index], out[target]] = [out[target], out[index]];
  return out;
}

function withSection(state: readonly LayoutSection[], index: number, change: (s: LayoutSection) => LayoutSection): LayoutSection[] {
  return state.map((s, i) => (i === index ? change(s) : s));
}

/** Every edit the editor makes. Never mutates; an out-of-range index changes nothing. */
export function layoutReducer(state: LayoutSection[], action: LayoutAction): LayoutSection[] {
  switch (action.type) {
    case "replace":
      return action.sections.map((s) => ({
        ...s,
        ...(s.type === "banner"
          ? { items: undefined, banners: (s.banners ?? []).map((b) => ({ ...b })) }
          : { items: [...(s.items ?? [])] }),
        ...(s.soon ? { soon: s.soon.map((x) => ({ ...x })) } : {}),
      }));
    case "add":
      return state.length >= MAX_SECTIONS ? state : [...state, newSection(action.sectionType, state)];
    case "remove":
      return state.filter((_, i) => i !== action.index);
    case "move":
      return move(state, action.index, action.delta);
    case "patch":
      return withSection(state, action.index, (s) => {
        const next = { ...s, ...action.patch };
        // Changing a category section's category unpins apps that belonged to the old one.
        if (s.type === "category" && action.patch.category && action.patch.category !== s.category) next.items = [];
        return next;
      });
    case "addItem":
      return withSection(state, action.index, (s) => {
        const items = s.items ?? [];
        return items.includes(action.value) || items.length >= MAX_SECTION_ITEMS ? s : { ...s, items: [...items, action.value] };
      });
    case "removeItem":
      return withSection(state, action.index, (s) => ({ ...s, items: (s.items ?? []).filter((_, j) => j !== action.item) }));
    case "moveItem":
      return withSection(state, action.index, (s) => ({ ...s, items: move(s.items ?? [], action.item, action.delta) }));
    case "addSub":
      return withSection(state, action.index, (s) => {
        if (action.list === "banners") {
          const banners = s.banners ?? [];
          if (s.type !== "banner" || banners.length >= MAX_BANNERS) return s;
          return { ...s, banners: [...banners, { id: unusedId("banner", new Set(banners.map((b) => b.id))), image_url: "" }] };
        }
        const soon = s.soon ?? [];
        if (!acceptsSoon(s.type) || soon.length >= MAX_SOON) return s;
        return { ...s, soon: [...soon, { id: unusedId("soon", new Set(soon.map((x) => x.id))), title: "", icon_url: "" }] };
      });
    case "removeSub":
      return withSection(state, action.index, (s) =>
        action.list === "banners"
          ? { ...s, banners: (s.banners ?? []).filter((_, j) => j !== action.item) }
          : { ...s, soon: (s.soon ?? []).filter((_, j) => j !== action.item) },
      );
    case "moveSub":
      return withSection(state, action.index, (s) =>
        action.list === "banners"
          ? { ...s, banners: move(s.banners ?? [], action.item, action.delta) }
          : { ...s, soon: move(s.soon ?? [], action.item, action.delta) },
      );
    case "patchBanner":
      return withSection(state, action.index, (s) => ({
        ...s,
        banners: (s.banners ?? []).map((b, j) => (j === action.item ? { ...b, ...action.patch } : b)),
      }));
    case "patchSoon":
      return withSection(state, action.index, (s) => ({
        ...s,
        soon: (s.soon ?? []).map((x, j) => (j === action.item ? { ...x, ...action.patch } : x)),
      }));
    case "bannerLink":
      return withSection(state, action.index, (s) => ({
        ...s,
        banners: (s.banners ?? []).map((b, j) => {
          if (j !== action.item || bannerLink(b) === action.link) return b;
          // Switching keeps nothing of the other choice: a banner leads to one place.
          const rest: Banner = { ...b };
          delete rest.app;
          delete rest.url;
          return action.link === "app" ? { ...rest, app: "" } : action.link === "url" ? { ...rest, url: "" } : rest;
        }),
      }));
  }
}

/** Whether a section of `type` may carry soon tiles. */
export function acceptsSoon(type: SectionType): boolean {
  return type === "featured" || type === "grid" || type === "category";
}

/**
 * The sections as the module stores them: only the fields each type reads.
 * The module decodes strictly (an unknown field is refused), and a grid's
 * `limit` or a featured strip's `category` would be exactly that.
 */
export function toPayload(sections: readonly LayoutSection[]): LayoutSection[] {
  return sections.map((s) => {
    const title = (s.title ?? "").trim();
    const base: LayoutSection = { id: s.id.trim(), type: s.type, ...(title ? { title } : {}) };
    const items = [...(s.items ?? [])];
    // An empty list is left out: the module refuses `soon` on a categories section even when it is [].
    const soon = acceptsSoon(s.type) && s.soon?.length ? { soon: s.soon.map(soonPayload) } : {};
    switch (s.type) {
      case "banner":
        return { ...base, banners: (s.banners ?? []).map(bannerPayload) };
      case "grid":
        return { ...base, items, ...(s.columns ? { columns: s.columns } : {}), ...soon };
      case "category":
        return { ...base, category: s.category ?? "", ...(items.length ? { items } : {}), ...(s.limit ? { limit: s.limit } : {}), ...soon };
      case "featured":
        return { ...base, items, ...soon };
      default:
        return { ...base, items };
    }
  });
}

/** A banner as stored: empty optional fields left out, so "leads nowhere" is the absence of both. */
function bannerPayload(b: Banner): Banner {
  const title = (b.title ?? "").trim();
  const subtitle = (b.subtitle ?? "").trim();
  const app = (b.app ?? "").trim();
  const url = (b.url ?? "").trim();
  return {
    id: b.id.trim(),
    image_url: b.image_url.trim(),
    ...(title ? { title } : {}),
    ...(subtitle ? { subtitle } : {}),
    ...(app ? { app } : {}),
    ...(url ? { url } : {}),
  };
}

function soonPayload(x: SoonItem): SoonItem {
  return { id: x.id.trim(), title: x.title.trim(), icon_url: x.icon_url.trim() };
}

/** Whether two versions of the sections would be stored the same. */
export function sameSections(a: readonly LayoutSection[], b: readonly LayoutSection[]): boolean {
  return JSON.stringify(toPayload(a)) === JSON.stringify(toPayload(b));
}

/**
 * What the module's sectionIssues would refuse on save, at the same paths, so
 * the editor can mark a field before the round trip. The server still has the
 * last word; its issues are shown the same way.
 */
export function localIssues(sections: readonly LayoutSection[], t: Translate): Issue[] {
  const issues: Issue[] = [];
  if (sections.length > MAX_SECTIONS) issues.push({ path: "sections", message: t("miniapp.layout.error_too_many", { max: MAX_SECTIONS }) });
  const seen = new Set<string>();
  sections.forEach((s, i) => {
    const at = `sections[${i}]`;
    const add = (field: string, key: DictionaryKey, vars?: Record<string, string | number>) =>
      issues.push({ path: at + field, message: t(key, vars) });
    if (!SECTION_ID_RE.test(s.id)) add(".id", "miniapp.layout.error_id");
    else if (seen.has(s.id)) add(".id", "miniapp.layout.error_id_taken");
    seen.add(s.id);
    if ([...(s.title ?? "").trim()].length > MAX_TITLE) add(".title", "miniapp.layout.error_title", { max: MAX_TITLE });
    const items = s.items ?? [];
    const runes = (v: string | undefined) => [...(v ?? "").trim()].length;
    const checkItems = (min: number, valid: (v: string) => boolean) => {
      if (items.length < min) add(".items", "miniapp.layout.error_items_empty");
      if (items.length > MAX_SECTION_ITEMS) add(".items", "miniapp.layout.error_items_many", { max: MAX_SECTION_ITEMS });
      const dup = new Set<string>();
      items.forEach((v, j) => {
        if (!valid(v) || dup.has(v)) add(`.items[${j}]`, "miniapp.layout.error_item", { item: v });
        dup.add(v);
      });
    };
    const checkSoon = () => {
      const soon = s.soon ?? [];
      if (soon.length > MAX_SOON) add(".soon", "miniapp.layout.error_soon_many", { max: MAX_SOON });
      const ids = new Set<string>();
      soon.forEach((x, j) => {
        const id = x.id.trim();
        if (!SECTION_ID_RE.test(id)) add(`.soon[${j}].id`, "miniapp.layout.error_id");
        else if (ids.has(id)) add(`.soon[${j}].id`, "miniapp.layout.error_sub_id_taken");
        ids.add(id);
        const n = runes(x.title);
        if (n < 1 || n > MAX_SOON_TITLE) add(`.soon[${j}].title`, "miniapp.layout.error_soon_title", { max: MAX_SOON_TITLE });
        if (!isAssetUrl(x.icon_url.trim())) add(`.soon[${j}].icon_url`, "miniapp.layout.error_asset_url", { max: MAX_ASSET_URL });
      });
    };
    switch (s.type) {
      case "featured":
      case "grid":
        // Soon tiles alone make a real section: a group's services, announced before any of them is an app.
        checkItems((s.soon ?? []).length > 0 ? 0 : 1, (v) => SLUG_RE.test(v));
        if (s.type === "grid" && s.columns && !(GRID_COLUMNS as readonly number[]).includes(s.columns))
          add(".columns", "miniapp.layout.error_columns");
        checkSoon();
        break;
      case "category":
        if (!isCategory(s.category ?? "")) add(".category", "miniapp.layout.error_category");
        checkItems(0, (v) => SLUG_RE.test(v));
        if ((s.limit ?? 0) < 0 || (s.limit ?? 0) > MAX_SECTION_ITEMS)
          add(".limit", "miniapp.layout.error_limit", { max: MAX_SECTION_ITEMS });
        checkSoon();
        break;
      case "categories":
        checkItems(1, isCategory);
        break;
      case "banner": {
        const banners = s.banners ?? [];
        if (banners.length === 0) add(".banners", "miniapp.layout.error_banners_empty");
        if (banners.length > MAX_BANNERS) add(".banners", "miniapp.layout.error_banners_many", { max: MAX_BANNERS });
        const ids = new Set<string>();
        banners.forEach((b, j) => {
          const at = `.banners[${j}]`;
          const id = b.id.trim();
          if (!SECTION_ID_RE.test(id)) add(`${at}.id`, "miniapp.layout.error_id");
          else if (ids.has(id)) add(`${at}.id`, "miniapp.layout.error_sub_id_taken");
          ids.add(id);
          if (!isAssetUrl(b.image_url.trim())) add(`${at}.image_url`, "miniapp.layout.error_asset_url", { max: MAX_ASSET_URL });
          if (runes(b.title) > MAX_BANNER_TITLE) add(`${at}.title`, "miniapp.layout.error_title", { max: MAX_BANNER_TITLE });
          if (runes(b.subtitle) > MAX_BANNER_SUBTITLE) add(`${at}.subtitle`, "miniapp.layout.error_subtitle", { max: MAX_BANNER_SUBTITLE });
          const app = (b.app ?? "").trim();
          const url = (b.url ?? "").trim();
          if (b.app !== undefined && !SLUG_RE.test(app)) add(`${at}.app`, "miniapp.layout.error_banner_app");
          if (b.url !== undefined && !isHttpsUrl(url)) add(`${at}.url`, "miniapp.layout.error_banner_url", { max: MAX_ASSET_URL });
          if (app && url) add(at, "miniapp.layout.error_banner_both");
        });
        break;
      }
    }
  });
  return issues;
}

/**
 * Where an issue points: a section (and a field, an item in it, and a field
 * of that item — `sections[0].banners[1].image_url`), or the layout as a whole.
 */
export interface IssueTarget {
  section: number | null;
  field: string | null;
  item: number | null;
  sub: string | null;
  message: string;
}

const PATH_RE = /^sections\[(\d+)\](?:\.([a-z_]+)(?:\[(\d+)\](?:\.([a-z_]+))?)?)?$/;

export function targetOf(issue: Issue): IssueTarget {
  const match = PATH_RE.exec(issue.path);
  if (!match) return { section: null, field: null, item: null, sub: null, message: issue.message };
  return {
    section: Number(match[1]),
    field: match[2] ?? null,
    item: match[3] === undefined ? null : Number(match[3]),
    sub: match[4] ?? null,
    message: issue.message,
  };
}

/** The issues that belong to section `index`. */
export function sectionIssues(issues: readonly Issue[], index: number): IssueTarget[] {
  return issues.map(targetOf).filter((target) => target.section === index);
}

/** The issues no section owns: the layout's own ("sections", "note"). */
export function layoutLevelIssues(issues: readonly Issue[]): Issue[] {
  return issues.filter((issue) => targetOf(issue).section === null);
}

/** The apps a person can be shown: approved, and live or under maintenance (App.Published). */
export function publishedApps(apps: readonly DevApp[]): DevApp[] {
  return apps.filter((a) => a.review_status === "approved" && (a.status === "active" || a.status === "maintenance"));
}

/** What may still be added to a section: slugs of published apps not in it (of its category, for a category section), or unused category codes. */
export function choicesFor(section: LayoutSection, published: readonly DevApp[]): string[] {
  const used = new Set(section.items ?? []);
  if (section.type === "categories") return CATEGORIES.filter((c) => !used.has(c));
  return published
    .filter((a) => !used.has(a.slug) && (section.type !== "category" || a.category === section.category))
    .map((a) => a.slug)
    .sort();
}

/** The section's slugs (a banner section's: its banners' apps) that name no published app — publishing would be refused over them. */
export function unpublishedItems(section: LayoutSection, published: readonly DevApp[]): string[] {
  if (section.type === "categories") return [];
  const live = new Set(published.map((a) => a.slug));
  const slugs =
    section.type === "banner" ? (section.banners ?? []).map((b) => (b.app ?? "").trim()).filter(Boolean) : (section.items ?? []);
  return slugs.filter((slug) => !live.has(slug));
}

/** The published apps a banner may open, by slug. */
export function bannerChoices(published: readonly DevApp[]): string[] {
  return published.map((a) => a.slug).sort();
}
