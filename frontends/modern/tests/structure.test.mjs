// The shape of src/: who may import whom, how long a file may grow, how files
// are named.
//
//   src/shared    imports nothing above it (no shell, no feature, no portal)
//   src/shell     the frame; it composes features and portals, and each one it
//                 reaches into is listed with the reason
//   src/features  one folder per capability more than one portal uses; a
//                 feature reaching into another, or into a portal, is listed
//                 with the reason
//   src/portals   me (a person's), org (an organisation's), admin (the
//                 operator's console): each composes features freely, and one
//                 reaching into another is listed with the reason
//                 (docs/PORTALS.md; the backend's planes_test.go is the same idea)
//   src/app       routes; may import anything
//
// The lists in structure-allowlist.json only shrink: an entry that is no
// longer needed fails until it is deleted, and a long file or a thick page
// that is listed may not grow past the length it was listed at.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { test } from "vitest";

const frontend = join(import.meta.dirname, "..");
const allow = JSON.parse(readFileSync(join(import.meta.dirname, "structure-allowlist.json"), "utf8"));

function walk(dir) {
  return readdirSync(join(frontend, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = posix.join(dir, entry.name);
    return entry.isDirectory() ? walk(rel) : [rel];
  });
}
const files = walk("src").filter((f) => /\.(ts|tsx|mjs|js|css)$/.test(f));
assert.ok(files.length > 400, `src/ has ${files.length} source files; the walk is reading the wrong tree`);

const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\(\s*)(['"])((?:@\/|\.\.?\/)[^'"]*)\1/g;
const EXTS = ["", ".ts", ".tsx", ".mjs", ".js", "/index.ts", "/index.tsx"];

function resolve(from, specifier) {
  const base = specifier.startsWith("@/")
    ? posix.join("src", specifier.slice(2))
    : posix.normalize(posix.join(posix.dirname(from), specifier));
  for (const ext of EXTS) if (existsSync(join(frontend, base + ext)) && /\.\w+$/.test(base + ext)) return base + ext;
  return null;
}

/** "shared", "shell", "app", "feature:<name>" or "portal:<name>". */
function layer(path) {
  const [, top, name] = path.split("/");
  if (top === "features") return `feature:${name}`;
  if (top === "portals") return `portal:${name}`;
  return top;
}
const reachable = (b) => b.startsWith("feature:") || b.startsWith("portal:");

const edges = files.flatMap((from) =>
  [...readFileSync(join(frontend, from), "utf8").matchAll(SPECIFIER)]
    .map((m) => resolve(from, m[2]))
    .filter(Boolean)
    .map((to) => ({ from, to, a: layer(from), b: layer(to) })),
);

/** Checks a set of found keys against an allowlist section: unlisted ones and stale ones both fail. */
function againstList(found, listed, what) {
  const unlisted = [...found].filter((k) => !(k in listed)).sort();
  const stale = Object.keys(listed)
    .filter((k) => !found.has(k))
    .sort();
  assert.deepEqual(unlisted, [], `${what} not in structure-allowlist.json — fix it, or list it with the reason`);
  assert.deepEqual(stale, [], `${what} listed in structure-allowlist.json that no longer exist — delete the entries`);
}

test("shared imports neither the shell, a feature nor a portal", () => {
  const bad = edges.filter((e) => e.a === "shared" && (e.b === "shell" || reachable(e.b)));
  assert.deepEqual(
    bad.map((e) => `${e.from} → ${e.to}`),
    [],
  );
});

test("the shell reaches into a feature or a portal only where listed", () => {
  const found = new Set(edges.filter((e) => e.a === "shell" && reachable(e.b)).map((e) => `${e.from} → ${e.to}`));
  againstList(found, allow.shellFeature, "shell → feature/portal imports");
});

test("a feature reaches into another only where listed", () => {
  const found = new Set(
    edges.filter((e) => e.a.startsWith("feature:") && e.b.startsWith("feature:") && e.a !== e.b).map((e) => `${e.from} → ${e.to}`),
  );
  againstList(found, allow.crossFeature, "cross-feature imports");
});

test("a feature reaches into a portal only where listed", () => {
  const found = new Set(edges.filter((e) => e.a.startsWith("feature:") && e.b.startsWith("portal:")).map((e) => `${e.from} → ${e.to}`));
  againstList(found, allow.featurePortal, "feature → portal imports");
});

test("a portal reaches into another only where listed", () => {
  const found = new Set(
    edges.filter((e) => e.a.startsWith("portal:") && e.b.startsWith("portal:") && e.a !== e.b).map((e) => `${e.from} → ${e.to}`),
  );
  againstList(found, allow.crossPortal, "cross-portal imports");
});

function lines(path) {
  return readFileSync(join(frontend, path), "utf8").split("\n").length;
}

/** Long files: over the limit and unlisted fails; listed and grown fails; listed and now within the limit fails. */
function sizeRule(candidates, limit, listed, what) {
  const over = candidates.filter((f) => lines(f) > limit);
  const problems = [];
  for (const f of over) {
    if (!(f in listed)) problems.push(`${f}: ${lines(f)} lines, over ${limit}`);
    else if (lines(f) > listed[f]) problems.push(`${f}: grew to ${lines(f)} lines, listed at ${listed[f]}`);
  }
  for (const f of Object.keys(listed)) {
    if (!over.includes(f)) problems.push(`${f}: listed, now within ${limit} lines (or gone) — delete the entry`);
  }
  assert.deepEqual(problems.sort(), [], what);
}

test("no file is longer than 500 lines unless listed", () => {
  sizeRule(files, 500, allow.long, "long files");
});

test("no page.tsx is longer than 30 lines unless listed", () => {
  sizeRule(
    files.filter((f) => f.endsWith("/page.tsx")),
    30,
    allow.thickPages,
    "thick pages",
  );
});

test("a file that loads in an effect holds its loading state in useResource unless listed", () => {
  // useEffect( + setLoading( in one file is a hand-written load; the list says why it is not a mount load.
  const found = new Set(
    files
      .filter((f) => f.endsWith(".tsx"))
      .filter((f) => {
        const text = readFileSync(join(frontend, f), "utf8");
        return text.includes("useEffect(") && text.includes("setLoading(");
      }),
  );
  againstList(found, allow.handLoaded, "hand-loaded files");
});

const RESERVED =
  /^(page|layout|route|error|not-found|global-error|loading|template|default|manifest|providers|opengraph-image|twitter-image|icon|apple-icon|sitemap|robots)\./;

test("file names are kebab-case", () => {
  const bad = walk("src").filter((path) => {
    if (allow.namePrefixes.some((prefix) => path.startsWith(prefix))) return false;
    // A folder under src/app is a URL segment (.well-known, assetlinks.json); the parity check owns those.
    const parts = path.split("/").slice(1);
    const checked = path.startsWith("src/app/") ? parts.slice(-1) : parts;
    return checked.some((part) => !/^[([]/.test(part) && !RESERVED.test(part) && !/^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9-]+)*$/.test(part));
  });
  assert.deepEqual(bad, []);
});
