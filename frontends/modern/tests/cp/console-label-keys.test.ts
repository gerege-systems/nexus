// @vitest-environment node
//
// The console's rail is drawn from two places that have to agree with a
// third: the Go builtin/core apps (backend/internal/console/apps/builtin.go)
// and the console frame's own offline fallback (src/portals/admin/console/Console.tsx)
// both name translation keys, and every one they name has to exist in
// src/shared/i18n/addons/cp.ts — or the rail shows the raw key instead of a word.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";

const root = join(import.meta.dirname, "..", "..");

const builtinSource = readFileSync(join(root, "..", "..", "backend", "internal", "console", "apps", "builtin.go"), "utf8");
// The frame's fallback rail lives with Settings' own parts (settings-nav.tsx).
const consoleSource = readFileSync(join(root, "src", "portals", "admin", "console", "settings-nav.tsx"), "utf8");
// The console's dictionary is addons/cp.ts and its phone screens' addons/cp-mobile.ts, registered together (src/shared/i18n/apps/cp.ts).
const i18nSource = ["cp.ts", "cp-mobile.ts"]
  .map((file) => readFileSync(join(root, "src", "shared", "i18n", "addons", file), "utf8"))
  .join("\n");

function keysFrom(source: string, pattern: RegExp): Set<string> {
  return new Set([...source.matchAll(pattern)].map(([, key]) => key));
}

test("every cp.… key the builtin/core apps name is one the console's i18n knows", () => {
  const keys = keysFrom(builtinSource, /Label:\s*"(cp\.[^"]+)"/g);
  expect(keys.size).toBeGreaterThan(0);
  for (const key of keys) {
    expect(i18nSource.includes(`"${key}":`), `${key} is named in builtin.go but missing from addons/cp.ts`).toBe(true);
  }
});

test("every cp.… key the console frame's fallback rail names is one the console's i18n knows", () => {
  const start = consoleSource.indexOf("const FALLBACK");
  expect(start, "settings-nav.tsx no longer carries a FALLBACK rail").not.toBe(-1);
  const block = consoleSource.slice(start, consoleSource.indexOf("\n];", start));

  const keys = new Set([...keysFrom(block, /label:\s*"(cp\.[^"]+)"/g), ...keysFrom(block, /id:\s*"(cp\.group\.[^"]+)"/g)]);
  expect(keys.size).toBeGreaterThan(0);
  for (const key of keys) {
    expect(i18nSource.includes(`"${key}":`), `${key} is named in settings-nav.tsx's FALLBACK but missing from addons/cp.ts`).toBe(true);
  }
});
