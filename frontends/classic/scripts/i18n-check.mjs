#!/usr/bin/env node
/**
 * Audits the dictionary: every key has both of the interface's languages.
 *
 *   npm run i18n:check
 *
 * `t()` falls back to English for a key with no Mongolian, which is the right
 * runtime behaviour and the wrong thing to discover from a screenshot.
 * `--warn` is accepted (CI passes it) and changes nothing: a missing mn or en
 * is a mistake, not backlog.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadDictionary } from "./i18n-layout.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const I18N = path.join(HERE, "..", "src", "shared", "i18n");

const dictionary = await loadDictionary(I18N);
let missing = 0;
for (const [key, entry] of Object.entries(dictionary)) {
  for (const required of ["mn", "en"]) {
    if (!entry?.[required]) {
      console.error(`✗ ${key}: missing ${required} in the source dictionary`);
      missing += 1;
    }
  }
}

console.log(`${Object.keys(dictionary).length} keys, ${missing} missing.`);
if (missing) process.exit(1);
