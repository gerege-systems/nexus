/**
 * The home-screen layout editor's state (src/features/miniapp/layout-editor.ts),
 * held to the module's own rules (geregeapp.mn modules/miniapp/layout.go):
 * what a section of each type stores, what a save would refuse and at which
 * path, and where a refusal's path lands on the screen — banners and «soon»
 * tiles included (layout v2, 2026-10-26).
 */
import { describe, expect, test } from "vitest";
import type { DevApp } from "@/features/miniapp/api/miniapp";
import type { LayoutSection } from "@/features/miniapp/api/miniapp-console";
import {
  bannerLink,
  choicesFor,
  isAssetUrl,
  isHttpsUrl,
  layoutLevelIssues,
  layoutReducer,
  localIssues,
  newSection,
  newSectionId,
  publishedApps,
  sameSections,
  sectionIssues,
  targetOf,
  toPayload,
  unpublishedItems,
} from "@/features/miniapp/layout-editor";
import { APP } from "./helpers/miniapp";

const t = (key: string, vars?: Record<string, string | number>) => (vars ? `${key} ${JSON.stringify(vars)}` : key);

const app = (slug: string, category: string, extra: Partial<DevApp> = {}): DevApp => ({
  ...APP,
  id: `id-${slug}`,
  slug,
  name: slug.toUpperCase(),
  category,
  review_status: "approved",
  status: "active",
  ...extra,
});

const FEATURED: LayoutSection = { id: "featured", type: "featured", title: "", items: ["shop", "taxi"] };

describe("layoutReducer", () => {
  test("adds sections with unused ids and the module's defaults", () => {
    let state: LayoutSection[] = [];
    state = layoutReducer(state, { type: "add", sectionType: "grid" });
    state = layoutReducer(state, { type: "add", sectionType: "grid" });
    state = layoutReducer(state, { type: "add", sectionType: "category" });
    state = layoutReducer(state, { type: "add", sectionType: "category" });
    expect(state.map((s) => s.id)).toEqual(["grid", "grid-2", "category", "category-2"]);
    expect(state[0].columns).toBe(4);
    // A second category section takes the next category nobody uses.
    expect(state[2].category).toBe("travel");
    expect(state[3].category).toBe("shopping");
  });

  test("moves sections and items, and ignores a move past either end", () => {
    const state = [FEATURED, newSection("grid", [FEATURED])];
    expect(layoutReducer(state, { type: "move", index: 1, delta: -1 }).map((s) => s.id)).toEqual(["grid", "featured"]);
    expect(layoutReducer(state, { type: "move", index: 0, delta: -1 }).map((s) => s.id)).toEqual(["featured", "grid"]);
    expect(layoutReducer(state, { type: "moveItem", index: 0, item: 0, delta: 1 })[0].items).toEqual(["taxi", "shop"]);
  });

  test("adds an item once, removes it, and never mutates the state it was given", () => {
    const state = [FEATURED];
    const added = layoutReducer(state, { type: "addItem", index: 0, value: "food" });
    expect(added[0].items).toEqual(["shop", "taxi", "food"]);
    expect(layoutReducer(added, { type: "addItem", index: 0, value: "food" })[0].items).toEqual(["shop", "taxi", "food"]);
    expect(layoutReducer(added, { type: "removeItem", index: 0, item: 1 })[0].items).toEqual(["shop", "food"]);
    expect(state[0].items).toEqual(["shop", "taxi"]);
  });

  test("changing a category section's category unpins the old category's apps", () => {
    const section: LayoutSection = { id: "c", type: "category", category: "shopping", items: ["shop"] };
    const next = layoutReducer([section], { type: "patch", index: 0, patch: { category: "travel" } });
    expect(next[0]).toMatchObject({ category: "travel", items: [] });
  });
});

describe("toPayload", () => {
  test("keeps only the fields each type reads — the module refuses unknown ones", () => {
    const sections: LayoutSection[] = [
      { id: "f", type: "featured", title: "  Онцлох  ", items: ["shop"], columns: 4, limit: 3, category: "food" },
      { id: "g", type: "grid", title: "", items: ["shop"], columns: 5 },
      { id: "c", type: "category", title: "", items: [], category: "food", limit: 0 },
      { id: "k", type: "categories", items: ["food", "travel"] },
    ];
    expect(toPayload(sections)).toEqual([
      { id: "f", type: "featured", title: "Онцлох", items: ["shop"] },
      { id: "g", type: "grid", items: ["shop"], columns: 5 },
      { id: "c", type: "category", category: "food" },
      { id: "k", type: "categories", items: ["food", "travel"] },
    ]);
  });

  test("two versions that store the same are the same, whatever the editor holds", () => {
    expect(sameSections([{ ...FEATURED, title: " " }], [{ ...FEATURED, title: undefined }])).toBe(true);
    expect(sameSections([FEATURED], [{ ...FEATURED, items: ["taxi", "shop"] }])).toBe(false);
  });
});

describe("localIssues", () => {
  test("names what a save would refuse, at the module's paths", () => {
    const issues = localIssues(
      [
        { id: "Bad Id", type: "featured", items: [] },
        { id: "dup", type: "grid", items: ["shop", "shop"], columns: 7 },
        { id: "dup", type: "category", category: "nope", limit: 99 },
        { id: "cats", type: "categories", items: ["food", "boats"] },
      ],
      t,
    );
    expect(issues.map((i) => i.path)).toEqual([
      "sections[0].id",
      "sections[0].items",
      "sections[1].items[1]",
      "sections[1].columns",
      "sections[2].id",
      "sections[2].category",
      "sections[2].limit",
      "sections[3].items[1]",
    ]);
  });

  test("a valid layout has no issues", () => {
    expect(localIssues([FEATURED, newSection("categories", [FEATURED])], t)).toEqual([]);
  });
});

describe("where an issue lands", () => {
  test("a section's field and item, or the layout itself", () => {
    expect(targetOf({ path: "sections[2].items[1]", message: "m" })).toEqual({
      section: 2,
      field: "items",
      item: 1,
      sub: null,
      message: "m",
    });
    expect(targetOf({ path: "sections[0].banners[1].image_url", message: "m" })).toEqual({
      section: 0,
      field: "banners",
      item: 1,
      sub: "image_url",
      message: "m",
    });
    expect(targetOf({ path: "sections[3].soon[0]", message: "m" })).toMatchObject({ section: 3, field: "soon", item: 0, sub: null });
    expect(targetOf({ path: "sections[0].title", message: "m" })).toMatchObject({ section: 0, field: "title", item: null });
    expect(targetOf({ path: "sections[4]", message: "m" })).toMatchObject({ section: 4, field: null });
    expect(targetOf({ path: "sections", message: "m" }).section).toBeNull();

    const issues = [
      { path: "sections", message: "one at least" },
      { path: "sections[1].items[0]", message: "not published" },
      { path: "note", message: "too long" },
    ];
    expect(sectionIssues(issues, 1)).toEqual([{ section: 1, field: "items", item: 0, sub: null, message: "not published" }]);
    expect(sectionIssues(issues, 0)).toEqual([]);
    expect(layoutLevelIssues(issues).map((i) => i.path)).toEqual(["sections", "note"]);
  });
});

describe("what may be added", () => {
  const apps = [
    app("shop", "shopping"),
    app("taxi", "transport"),
    app("food", "food", { status: "maintenance" }),
    app("draft", "shopping", { review_status: "in_review", status: "draft" }),
    app("off", "shopping", { status: "disabled" }),
  ];
  const published = publishedApps(apps);

  test("published means approved and live or under maintenance", () => {
    expect(published.map((a) => a.slug)).toEqual(["shop", "taxi", "food"]);
  });

  test("a section is offered the published apps it lacks; a category section only its own category's", () => {
    expect(choicesFor({ id: "f", type: "featured", items: ["shop"] }, published)).toEqual(["food", "taxi"]);
    expect(choicesFor({ id: "c", type: "category", category: "shopping", items: [] }, published)).toEqual(["shop"]);
    expect(choicesFor({ id: "k", type: "categories", items: ["food"] }, published)).not.toContain("food");
  });

  test("a slug naming no published app is flagged, never a category code", () => {
    expect(unpublishedItems({ id: "f", type: "featured", items: ["shop", "draft", "gone"] }, published)).toEqual(["draft", "gone"]);
    expect(unpublishedItems({ id: "k", type: "categories", items: ["food"] }, published)).toEqual([]);
  });

  test("ids continue past the ones taken", () => {
    expect(
      newSectionId("featured", [
        { id: "featured", type: "featured" },
        { id: "featured-2", type: "featured" },
      ]),
    ).toBe("featured-3");
  });
});

describe("banners", () => {
  const BANNERS: LayoutSection = {
    id: "promo",
    type: "banner",
    title: "",
    banners: [
      { id: "wallet", image_url: "/brand/miniapp/banners/wallet.jpg", title: " Gerege Wallet ", subtitle: "", app: "shop" },
      { id: "news", image_url: "https://example.mn/b.jpg", url: "https://example.mn/page" },
      { id: "plain", image_url: "/brand/miniapp/banners/gov.jpg", app: "", url: undefined },
    ],
  };

  test("a new banner section starts with one empty banner, and banners get unused ids", () => {
    const state = layoutReducer([], { type: "add", sectionType: "banner" });
    expect(state[0]).toEqual({ id: "banner", type: "banner", title: "", banners: [{ id: "banner", image_url: "" }] });
    const more = layoutReducer(state, { type: "addSub", index: 0, list: "banners" });
    expect(more[0].banners?.map((b) => b.id)).toEqual(["banner", "banner-2"]);
  });

  test("stores only what a banner says: no items on the section, empty fields left out", () => {
    expect(toPayload([{ ...BANNERS, items: [] }])).toEqual([
      {
        id: "promo",
        type: "banner",
        banners: [
          { id: "wallet", image_url: "/brand/miniapp/banners/wallet.jpg", title: "Gerege Wallet", app: "shop" },
          { id: "news", image_url: "https://example.mn/b.jpg", url: "https://example.mn/page" },
          { id: "plain", image_url: "/brand/miniapp/banners/gov.jpg" },
        ],
      },
    ]);
  });

  test("a banner leads to one place: switching drops the other", () => {
    expect(BANNERS.banners?.map(bannerLink)).toEqual(["app", "url", "app"]);
    let state = layoutReducer([BANNERS], { type: "bannerLink", index: 0, item: 0, link: "url" });
    expect(state[0].banners?.[0]).toMatchObject({ url: "" });
    expect(state[0].banners?.[0].app).toBeUndefined();
    state = layoutReducer(state, { type: "bannerLink", index: 0, item: 0, link: "none" });
    expect(bannerLink(state[0].banners![0])).toBe("none");
  });

  test("moves, patches and removes banners without touching the others", () => {
    let state = layoutReducer([BANNERS], { type: "moveSub", index: 0, list: "banners", item: 1, delta: -1 });
    expect(state[0].banners?.map((b) => b.id)).toEqual(["news", "wallet", "plain"]);
    state = layoutReducer(state, { type: "patchBanner", index: 0, item: 0, patch: { title: "Мэдээ" } });
    expect(state[0].banners?.[0]).toMatchObject({ id: "news", title: "Мэдээ" });
    state = layoutReducer(state, { type: "removeSub", index: 0, list: "banners", item: 2 });
    expect(state[0].banners?.map((b) => b.id)).toEqual(["news", "wallet"]);
    expect(BANNERS.banners?.map((b) => b.id)).toEqual(["wallet", "news", "plain"]);
  });

  test("names what the module would refuse, at its paths", () => {
    const issues = localIssues(
      [
        { id: "empty", type: "banner", banners: [] },
        {
          id: "bad",
          type: "banner",
          banners: [
            { id: "Bad", image_url: "http://example.mn/a.jpg", title: "x".repeat(61), subtitle: "y".repeat(101) },
            { id: "two", image_url: "/brand/../etc/passwd", app: "Not A Slug" },
            { id: "two", image_url: "javascript:alert(1)", url: "http://example.mn" },
            { id: "both", image_url: "https://example.mn/b.jpg", app: "shop", url: "https://example.mn" },
          ],
        },
        { id: "many", type: "banner", banners: Array.from({ length: 11 }, (_, j) => ({ id: `b${j}`, image_url: "/brand/b.jpg" })) },
      ],
      t,
    );
    expect(issues.map((i) => i.path)).toEqual([
      "sections[0].banners",
      "sections[1].banners[0].id",
      "sections[1].banners[0].image_url",
      "sections[1].banners[0].title",
      "sections[1].banners[0].subtitle",
      "sections[1].banners[1].image_url",
      "sections[1].banners[1].app",
      "sections[1].banners[2].id",
      "sections[1].banners[2].image_url",
      "sections[1].banners[2].url",
      "sections[1].banners[3]",
      "sections[2].banners",
    ]);
    expect(
      localIssues(
        [BANNERS].map((s) => ({ ...s, banners: s.banners?.slice(0, 2) })),
        t,
      ),
    ).toEqual([]);
  });

  test("a banner's app that is not published is flagged like any slug", () => {
    expect(unpublishedItems(BANNERS, publishedApps([app("taxi", "transport")]))).toEqual(["shop"]);
  });
});

describe("soon tiles", () => {
  const VEHICLE: LayoutSection = {
    id: "vehicle",
    type: "grid",
    title: "Тээврийн хэрэгсэл",
    items: [],
    columns: 4,
    soon: [{ id: "car-fines", title: " Торгууль ", icon_url: "/brand/miniapp/soon/car-fines.png" }],
  };

  test("a grid of only soon tiles is a real section, and is stored with them", () => {
    expect(localIssues([VEHICLE], t)).toEqual([]);
    expect(toPayload([VEHICLE])).toEqual([
      {
        id: "vehicle",
        type: "grid",
        title: "Тээврийн хэрэгсэл",
        items: [],
        columns: 4,
        soon: [{ id: "car-fines", title: "Торгууль", icon_url: "/brand/miniapp/soon/car-fines.png" }],
      },
    ]);
    // Without them the grid needs an app again.
    expect(localIssues([{ ...VEHICLE, soon: [] }], t).map((i) => i.path)).toEqual(["sections[0].items"]);
  });

  test("an empty list is left out, and a categories section never carries one", () => {
    expect(toPayload([{ ...VEHICLE, soon: [] }])[0]).not.toHaveProperty("soon");
    expect(toPayload([{ id: "k", type: "categories", items: ["food"], soon: VEHICLE.soon }])[0]).not.toHaveProperty("soon");
  });

  test("only featured, grid and category sections take them, up to the limit", () => {
    let state = layoutReducer([newSection("categories", []), VEHICLE], { type: "addSub", index: 0, list: "soon" });
    expect(state[0].soon).toBeUndefined();
    state = layoutReducer(state, { type: "addSub", index: 1, list: "soon" });
    expect(state[1].soon?.map((x) => x.id)).toEqual(["car-fines", "soon"]);
    state = layoutReducer(state, { type: "patchSoon", index: 1, item: 1, patch: { title: "Татвар" } });
    state = layoutReducer(state, { type: "moveSub", index: 1, list: "soon", item: 1, delta: -1 });
    expect(state[1].soon?.map((x) => x.title)).toEqual(["Татвар", " Торгууль "]);
    const full: LayoutSection = {
      ...VEHICLE,
      soon: Array.from({ length: 24 }, (_, j) => ({ id: `s${j}`, title: "x", icon_url: "/brand/x.png" })),
    };
    expect(layoutReducer([full], { type: "addSub", index: 0, list: "soon" })[0].soon).toHaveLength(24);
  });

  test("names what the module would refuse, at its paths", () => {
    const issues = localIssues(
      [
        {
          id: "c",
          type: "category",
          category: "services",
          soon: [
            { id: "dup", title: "", icon_url: "/brand/a.png" },
            { id: "dup", title: "x".repeat(41), icon_url: "data:image/png;base64,AA" },
          ],
        },
        { ...VEHICLE, soon: Array.from({ length: 25 }, (_, j) => ({ id: `s${j}`, title: "x", icon_url: "/brand/x.png" })) },
      ],
      t,
    );
    expect(issues.map((i) => i.path)).toEqual([
      "sections[0].soon[0].title",
      "sections[0].soon[1].id",
      "sections[0].soon[1].title",
      "sections[0].soon[1].icon_url",
      "sections[1].soon",
    ]);
  });
});

describe("picture addresses", () => {
  test("https on a named host, or a plain path under /brand/", () => {
    for (const ok of [
      "https://example.mn/a.jpg",
      "https://cdn.example.mn:8443/x/y.png?v=2",
      "/brand/miniapp/soon/car-fines.png",
      "/brand/a_b-c.d.jpg",
    ])
      expect(isAssetUrl(ok), ok).toBe(true);
    for (const bad of [
      "",
      "http://example.mn/a.jpg",
      "javascript:alert(1)",
      "data:image/png;base64,AA",
      "//example.mn/a.jpg",
      "/static/a.jpg",
      "/brand/",
      "/brand/../secret",
      "/brand/.hidden",
      "/brand/a%2e.jpg",
      "/brand/a.jpg?x=1",
      "https://user@example.mn/a.jpg",
      "https://example.mn/a b.jpg",
      "https://example.mn\\a.jpg",
      `https://example.mn/${"a".repeat(500)}`,
    ])
      expect(isAssetUrl(bad), bad).toBe(false);
  });

  test("a banner's link is https only — never a /brand/ path", () => {
    expect(isHttpsUrl("https://example.mn/page")).toBe(true);
    expect(isHttpsUrl("/brand/page")).toBe(false);
    expect(isHttpsUrl("https://")).toBe(false);
  });
});
