// The frame's colours are tokens (frontend/CLAUDE.md: "Tokens only … no hex in
// components"), so a deployment's theme and the dark mode reach every part of
// it. src/shell is where the rule is held first: every screen is drawn inside
// it.
//
// What is listed is what was there on 2026-11-12, and why it has not gone: the
// colour has no token yet (the design's blue hairlines #c9d6ff and #dce5ff,
// the «online» teal, a few greys between two tokens), or it is data rather
// than styling. The list only shrinks: a file may not hold more hex colours
// than it is listed at, a file not listed may hold none, and a file that has
// none left leaves the list.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { test } from "vitest";

const frontend = join(import.meta.dirname, "..");

const listed = {
  "src/shell/mini-panel.tsx": 1,
  "src/shell/phone-frame.tsx": 9,
  // Other products' marks (Google, Facebook, e-ID) in their own colours.
  "src/shell/provider-mark.tsx": 7,
  "src/shell/route-sub-tabs.tsx": 1,
  "src/shell/shell-parts.tsx": 2,
  "src/shell/tenant-choices.tsx": 4,
  "src/shell/tenant-switcher.tsx": 2,
  // The look a person may choose (LOOK_ACCENTS, DEFAULT_LOOK): colours as values, written to CSS variables.
  "src/shell/theme.tsx": 23,
  "src/shell/user-menu.tsx": 5,
  "src/shell/workspace-dialog.tsx": 2,
};

function walk(dir) {
  return readdirSync(join(frontend, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = posix.join(dir, entry.name);
    return entry.isDirectory() ? walk(rel) : [rel];
  });
}

// #rgb, #rgba, #rrggbb, #rrggbbaa — not an HTML entity (&#8203;) and not the tail of a word.
const HEX = /(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;

test("the shell holds no hex colour that is not listed", () => {
  const files = walk("src/shell").filter((f) => /\.(ts|tsx|mjs|js|css)$/.test(f));
  assert.ok(files.length > 20, `src/shell has ${files.length} source files; the walk is reading the wrong tree`);

  const found = {};
  for (const f of files) {
    const count = (readFileSync(join(frontend, f), "utf8").match(HEX) ?? []).length;
    if (count > 0) found[f] = count;
  }
  // The way out is a token: src/app/globals.css names them.
  const problems = [];
  for (const [f, count] of Object.entries(found)) {
    if (!(f in listed)) problems.push(`${f}: ${count} hex colours, none listed`);
    else if (count > listed[f]) problems.push(`${f}: grew to ${count} hex colours, listed at ${listed[f]}`);
  }
  for (const f of Object.keys(listed)) {
    if (!(f in found)) problems.push(`${f}: listed, now without a hex colour (or gone) — delete the entry`);
  }
  assert.deepEqual(problems.sort(), []);
});
