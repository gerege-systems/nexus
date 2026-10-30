import { expect, test, vi } from "vitest";

// Two pages, neither translated: the docs are Mongolian only.
vi.mock("@/features/docs/docs", () => ({
  docsManifest: () => [
    { slug: "index", translations: [] },
    { slug: "operations", translations: [] },
  ],
}));
vi.mock("@/features/docs/doc-article", () => ({ default: () => null }));

test("every page has its English frame, translated or not", async () => {
  const { generateStaticParams } = await import("@/app/(public)/docs/[slug]/[lang]/page");
  expect(generateStaticParams()).toEqual([
    { slug: "index", lang: "en" },
    { slug: "operations", lang: "en" },
  ]);
});
