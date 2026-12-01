/**
 * Where the dictionary lives on disk, for the scripts that read it.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

/**
 * Reads a dictionary module without a TypeScript loader. These files are
 * `export const x = {...}` where every value is a literal: data, not code.
 */
export async function loadModule(file) {
  const src = await readFile(file, "utf8");
  const start = src.indexOf("{", src.indexOf("export const"));
  const end = src.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error(`cannot read an object literal from ${file}`);
  return Function(`"use strict"; return (${src.slice(start, end + 1)});`)();
}

/** The hand-authored mn/en dictionary: base.ts, web.ts and every addon, merged. */
export async function loadDictionary(i18n) {
  const dictionary = {};
  Object.assign(dictionary, await loadModule(path.join(i18n, "base.ts")));
  Object.assign(dictionary, await loadModule(path.join(i18n, "web.ts")));
  for (const file of (await readdir(path.join(i18n, "addons"))).sort()) {
    if (file.endsWith(".ts")) Object.assign(dictionary, await loadModule(path.join(i18n, "addons", file)));
  }
  return dictionary;
}
