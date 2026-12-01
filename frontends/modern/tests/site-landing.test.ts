// The front page's shape is the deployment's (LANDING_SECTIONS), as it was
// before the 2026-11 design: a distribution's list keeps working.
import { expect, test, vi } from "vitest";

import { DEFAULT_SITE_SECTIONS, landingSectionsFromEnv, sitePagesFromEnv, storefrontPlacementFromEnv } from "@/features/site/landing";

const e = (vars: Record<string, string> = {}) => vars as NodeJS.ProcessEnv;

test("no list is the design's own page, with the platform's pages in the menu", () => {
  expect(landingSectionsFromEnv(e())).toEqual(DEFAULT_SITE_SECTIONS);
  expect(sitePagesFromEnv(e())).toBe(true);
});

test("a distribution's list is its page, in its order, and keeps the platform's pages out", () => {
  const env = e({ LANDING_SECTIONS: "hero,capabilities,showcase,technology,trust,cta" });
  expect(landingSectionsFromEnv(env)).toEqual(["hero", "capabilities", "showcase", "technology", "trust", "cta"]);
  expect(sitePagesFromEnv(env)).toBe(false);
});

test("an unknown name is skipped with a warning, a repeat drawn once", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(landingSectionsFromEnv(e({ LANDING_SECTIONS: "hero applications hero, trust" }))).toEqual(["hero", "trust"]);
  expect(warn).toHaveBeenCalledOnce();
  warn.mockRestore();
});

test("a list of nothing this page knows falls back to the default", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(landingSectionsFromEnv(e({ LANDING_SECTIONS: "applications" }))).toEqual(DEFAULT_SITE_SECTIONS);
});

test("the catalogue is the page unless it is asked to go under the hero", () => {
  expect(storefrontPlacementFromEnv(e())).toBe("top");
  expect(storefrontPlacementFromEnv(e({ LANDING_STOREFRONT: "below" }))).toBe("below");
});
