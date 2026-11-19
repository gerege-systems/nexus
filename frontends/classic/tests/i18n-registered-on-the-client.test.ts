// @vitest-environment node
/**
 * A dictionary (src/shared/i18n/apps/*) registers itself as a side effect of being
 * imported. Imported from a server component, that side effect happens on the
 * server only: the browser's registry never hears of it and every word renders
 * as its key. The public payment pages' layout (app/pay, since removed) did
 * exactly that — they showed `pay.state.waiting` to every customer (2026-10-29). Every module that
 * imports one must be a client module.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "vitest";

const root = join(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name.startsWith(".")) return [];
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

test("every dictionary is registered from a client module", () => {
  const offenders = ["src"]
    .flatMap((d) => files(join(root, d)))
    .filter((path) => {
      const source = readFileSync(path, "utf8");
      if (!/^import\s+["']@\/shared\/i18n\/apps\/[^"']+["'];?$/m.test(source)) return false;
      // The directive must come first, before anything but comments.
      const code = source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .trimStart();
      return !/^["']use client["']/.test(code);
    })
    .map((path) => relative(root, path));
  expect(offenders).toEqual([]);
});
