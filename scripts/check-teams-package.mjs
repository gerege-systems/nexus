#!/usr/bin/env node
/*
 * Nexus Template
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The Microsoft Teams app package builds, and holds what Teams asks of one.
 *
 *   node scripts/check-teams-package.mjs
 *
 * `scripts/teams-package.mjs` is run by hand, by whoever uploads the package to
 * a Teams admin centre, and nothing else ran it: a template edit that dropped a
 * field, an icon that was renamed or a missing `zip` showed up there, in front
 * of a customer's administrator. This runs the script the way that person does
 * and looks at what came out.
 *
 * What it checks: the manifest is JSON with no placeholder left, the fields the
 * Teams manifest schema requires are present and within its length limits, the
 * arguments landed where they belong, and the archive holds exactly the manifest
 * and the two icons it names, at the sizes Teams accepts (192x192 and 32x32).
 *
 * What it does NOT do: validate against Microsoft's JSON schema (that would be a
 * network fetch or a vendored copy) or upload anything. The client id below is
 * not a registration; no secret is involved.
 *
 * Exits non-zero on any problem.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEAMS = path.join(ROOT, "native-apps", "teams");
const OUT = path.join(TEAMS, "build");

const CLIENT = "00000000-0000-4000-8000-000000000000";
const DOMAIN = "embed.example.test";
const VERSION = "1.2.3";

const problems = [];
const fail = (msg) => problems.push(msg);

/** Width and height of a PNG, from its IHDR chunk; null when it is not one. */
function pngSize(file) {
  const b = readFileSync(file);
  const isPng =
    b.length >= 24 &&
    b.readUInt32BE(0) === 0x89504e47 &&
    b.readUInt32BE(4) === 0x0d0a1a0a &&
    b.toString("latin1", 12, 16) === "IHDR";
  return isPng ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
}

function check() {
  execFileSync(
    process.execPath,
    [path.join(ROOT, "scripts", "teams-package.mjs"), "--client", CLIENT, "--domain", DOMAIN, "--version", VERSION],
    { stdio: ["ignore", "ignore", "inherit"] },
  );

  const raw = readFileSync(path.join(OUT, "manifest.json"), "utf8");
  if (raw.includes("{{")) fail("manifest.json: a {{PLACEHOLDER}} was left unfilled");
  const manifest = JSON.parse(raw);

  const get = (key) => key.split(".").reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), manifest);
  /** A non-empty string at `key`, at most `max` characters; "" (and a problem) otherwise. */
  const text = (key, max) => {
    const v = get(key);
    if (typeof v !== "string" || v.trim() === "") {
      fail(`manifest.json: "${key}" is missing or empty`);
      return "";
    }
    if (max !== undefined && v.length > max) fail(`manifest.json: "${key}" is ${v.length} characters, Teams allows ${max}`);
    return v;
  };

  text("$schema");
  text("manifestVersion");
  if (text("version") !== VERSION) fail(`manifest.json: "version" is not the --version argument`);
  if (text("id") !== CLIENT) fail(`manifest.json: "id" is not the --client argument`);
  text("developer.name", 32);
  for (const key of ["developer.websiteUrl", "developer.privacyUrl", "developer.termsOfUseUrl"]) {
    const v = text(key);
    if (v !== "" && !v.startsWith("https://")) fail(`manifest.json: "${key}" must be an https address`);
  }
  // A privacy statement and terms of use are pages, not the site's front door.
  for (const key of ["developer.privacyUrl", "developer.termsOfUseUrl"]) {
    const v = get(key);
    let pathname = null;
    try {
      pathname = new URL(v).pathname;
    } catch {
      // reported above as missing or not https
    }
    if (pathname === "/") fail(`manifest.json: "${key}" points at the site root, not at a page`);
  }
  text("name.short", 30);
  text("name.full", 100);
  text("description.short", 80);
  text("description.full", 4000);
  if (!/^#[0-9a-fA-F]{6}$/.test(text("accentColor"))) fail(`manifest.json: "accentColor" is not #RRGGBB`);

  const tabs = get("staticTabs");
  if (!Array.isArray(tabs) || tabs.length === 0) {
    fail(`manifest.json: "staticTabs" has no tab`);
  } else {
    tabs.forEach((tab, i) => {
      for (const key of ["entityId", "name", "contentUrl"]) {
        if (typeof tab?.[key] !== "string" || tab[key] === "") fail(`manifest.json: staticTabs[${i}].${key} is missing`);
      }
      if (typeof tab?.contentUrl === "string" && !tab.contentUrl.startsWith(`https://${DOMAIN}/`)) {
        fail(`manifest.json: staticTabs[${i}].contentUrl is not on the --domain argument`);
      }
      if (!Array.isArray(tab?.scopes) || tab.scopes.length === 0) fail(`manifest.json: staticTabs[${i}].scopes is empty`);
    });
  }

  const domains = get("validDomains");
  if (!Array.isArray(domains) || !domains.includes(DOMAIN)) fail(`manifest.json: "validDomains" does not hold the --domain argument`);
  if (get("webApplicationInfo.id") !== CLIENT) fail(`manifest.json: "webApplicationInfo.id" is not the --client argument`);
  if (get("webApplicationInfo.resource") !== `api://${DOMAIN}/${CLIENT}`) {
    fail(`manifest.json: "webApplicationInfo.resource" is not api://<domain>/<client id>`);
  }

  const icons = [
    { key: "icons.color", size: 192 },
    { key: "icons.outline", size: 32 },
  ];
  const expected = ["manifest.json"];
  for (const icon of icons) {
    const name = text(icon.key);
    if (name === "") continue;
    if (name !== path.basename(name)) {
      fail(`manifest.json: "${icon.key}" must be a file name at the package root, not a path`);
      continue;
    }
    expected.push(name);
    let size = null;
    try {
      size = pngSize(path.join(TEAMS, name));
    } catch {
      fail(`native-apps/teams/${name}: named by "${icon.key}" but not there`);
      continue;
    }
    if (size === null) fail(`native-apps/teams/${name}: not a PNG`);
    else if (size[0] !== icon.size || size[1] !== icon.size) {
      fail(`native-apps/teams/${name}: ${size[0]}x${size[1]}, Teams asks for ${icon.size}x${icon.size}`);
    }
  }

  const zip = path.join(OUT, "gerege-nexus-teams.zip");
  const entries = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" })
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  if ([...entries].sort().join("\n") !== [...expected].sort().join("\n")) {
    fail(`gerege-nexus-teams.zip holds [${entries.join(", ")}], expected [${expected.join(", ")}] at its root`);
  }
  return entries.length;
}

let entryCount = 0;
try {
  entryCount = check();
} catch (err) {
  fail(`the package could not be built or read: ${err instanceof Error ? err.message : String(err)}`);
} finally {
  // The package is an artefact of this check, not something to leave in the tree.
  rmSync(OUT, { recursive: true, force: true });
}

if (problems.length) {
  for (const p of problems) console.error(`::error file=scripts/teams-package.mjs::${p}`);
  process.exit(1);
}
console.log(`Teams package: manifest fields present, ${entryCount} files in the archive, icons at 192x192 and 32x32.`);
