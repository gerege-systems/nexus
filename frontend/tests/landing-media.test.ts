// @vitest-environment node
/**
 * The landing page's pictures are the deployment's (LANDING_MEDIA_FILE), and
 * the deployment's `brand/` directory is served at /brand/… to show them.
 *
 * Both read operator-written input — a JSON file, a URL path — and both put
 * what they read in front of every visitor, so the rules here are the ones
 * about being wrong: a bad slot costs that slot, a bad file costs nothing, and
 * the directory gives out pictures and nothing else.
 */

import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, expect, test, vi } from "vitest";

import { brandAssetResponse, brandAssetType } from "@/shell/brand-assets";
import { DEFAULT_LANDING_MEDIA, imageURL, parseLandingMedia, srcSet } from "@/features/landing/landing-media";
import { landingMediaFromEnv, resetLandingMediaCache } from "@/features/landing/landing-media-env";

afterEach(() => {
  resetLandingMediaCache();
  vi.restoreAllMocks();
});

const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const env = (vars: Record<string, string> = {}) => vars as NodeJS.ProcessEnv;

test("a deployment that names no file gets the hero this image ships, and nothing else", () => {
  expect(landingMediaFromEnv(env())).toEqual(DEFAULT_LANDING_MEDIA);
  expect(DEFAULT_LANDING_MEDIA.showcase).toEqual([]);
  expect(DEFAULT_LANDING_MEDIA.cta).toBeNull();
});

test("a deployment's pictures are read from its file", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "landing-media-"));
  const file = path.join(dir, "media.json");
  writeFileSync(
    file,
    JSON.stringify({
      hero: {
        src: "/brand/landing/hero.webp",
        width: 1280,
        height: 1400,
        avif: "/brand/landing/hero-640.avif 640w, /brand/landing/hero.avif 1280w",
      },
      showcase: [{ src: "/brand/landing/a.webp", width: 780, height: 1696 }],
      features: [null, { src: "https://cdn.example.test/w.webp", width: 800, height: 600 }],
    }),
  );
  const media = landingMediaFromEnv(env({ LANDING_MEDIA_FILE: file }));
  expect(media.hero?.src).toBe("/brand/landing/hero.webp");
  expect(media.hero?.avif).toContain("640w");
  expect(media.showcase).toHaveLength(1);
  expect(media.features[0]).toBeNull();
  expect(media.features[1]?.src).toBe("https://cdn.example.test/w.webp");
});

test("a missing file is the quiet default; a broken one warns and changes nothing", () => {
  const warned = quiet();
  expect(landingMediaFromEnv(env({ LANDING_MEDIA_FILE: "/nonexistent/media.json" }))).toEqual(DEFAULT_LANDING_MEDIA);
  // The compose default names a file most deployments never write.
  expect(warned).not.toHaveBeenCalled();

  resetLandingMediaCache();
  const dir = mkdtempSync(path.join(tmpdir(), "landing-media-"));
  const file = path.join(dir, "media.json");
  writeFileSync(file, "{ not json");
  expect(landingMediaFromEnv(env({ LANDING_MEDIA_FILE: file }))).toEqual(DEFAULT_LANDING_MEDIA);
  expect(warned).toHaveBeenCalled();
});

test("a slot without its size is dropped: the page must not jump while it loads", () => {
  quiet();
  const media = parseLandingMedia({ hero: { src: "/brand/h.webp" }, showcase: [{ src: "/brand/a.webp", width: 10 }] });
  expect(media.hero).toEqual(DEFAULT_LANDING_MEDIA.hero);
  expect(media.showcase).toEqual([]);
});

test("an address is a path on this host or http(s), and nothing else", () => {
  expect(imageURL("/brand/x.webp")).toBe("/brand/x.webp");
  expect(imageURL("https://cdn.example.test/x.webp")).toBe("https://cdn.example.test/x.webp");
  for (const bad of ["javascript:alert(1)", "//evil.test/x.webp", "data:image/png;base64,AAAA", "x.webp", "/a b.webp", 42]) {
    expect(imageURL(bad)).toBe("");
  }
});

test("one bad candidate drops the whole srcset rather than half-applying it", () => {
  expect(srcSet("/a.webp 640w, /b.webp 1280w")).toBe("/a.webp 640w, /b.webp 1280w");
  expect(srcSet("/a.webp 640w, javascript:x 1280w")).toBeUndefined();
  expect(srcSet("/a.webp 2x")).toBeUndefined();
  expect(srcSet("")).toBeUndefined();
});

test("too many pictures are trimmed to what the sections have room for", () => {
  const shot = { src: "/brand/s.webp", width: 780, height: 1696 };
  const media = parseLandingMedia({ showcase: [shot, shot, shot, shot, shot], features: [shot, shot, shot, shot, shot, shot] });
  expect(media.showcase).toHaveLength(3);
  expect(media.features).toHaveLength(4);
});

// ── /brand/… ─────────────────────────────────────────────────────────────────

function brandDir() {
  const root = mkdtempSync(path.join(tmpdir(), "brand-"));
  mkdirSync(path.join(root, "landing"));
  writeFileSync(path.join(root, "landing", "hero.webp"), "RIFF....WEBP");
  writeFileSync(path.join(root, "logo.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>");
  writeFileSync(path.join(root, "copy.json"), "{}");
  writeFileSync(path.join(root, ".secret.png"), "x");
  const outside = mkdtempSync(path.join(tmpdir(), "outside-"));
  writeFileSync(path.join(outside, "leak.png"), "secret");
  symlinkSync(path.join(outside, "leak.png"), path.join(root, "link.png"));
  return root;
}

test("a picture in the mounted directory is served, with a type and a validator", async () => {
  const root = brandDir();
  const response = await brandAssetResponse(["landing", "hero.webp"], new Headers(), env({ BRAND_DIR: root }));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  const etag = response.headers.get("etag")!;
  expect(etag).toBeTruthy();

  const again = await brandAssetResponse(["landing", "hero.webp"], new Headers({ "if-none-match": etag }), env({ BRAND_DIR: root }));
  expect(again.status).toBe(304);
});

test("configuration, hidden files, traversal and links out of the directory are all a 404", async () => {
  const root = brandDir();
  for (const segments of [
    ["copy.json"],
    [".secret.png"],
    ["..", "etc", "passwd.png"],
    ["landing", "..", "..", "x.png"],
    ["link.png"],
    ["missing.png"],
    ["a/b.png"],
  ]) {
    const response = await brandAssetResponse(segments, new Headers(), env({ BRAND_DIR: root }));
    expect(response.status, segments.join("/")).toBe(404);
  }
});

test("an SVG is served sandboxed, so a script inside it cannot run on this origin", async () => {
  const root = brandDir();
  const response = await brandAssetResponse(["logo.svg"], new Headers(), env({ BRAND_DIR: root }));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-security-policy")).toContain("sandbox");
});

test("only pictures and fonts have a type at all", () => {
  expect(brandAssetType(["landing", "hero.avif"])).toBe("image/avif");
  expect(brandAssetType(["fonts", "a.woff2"])).toBe("font/woff2");
  expect(brandAssetType(["copy.json"])).toBeNull();
  expect(brandAssetType(["media.json"])).toBeNull();
  expect(brandAssetType(["index.html"])).toBeNull();
  expect(brandAssetType([])).toBeNull();
});
