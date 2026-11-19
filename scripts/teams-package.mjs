#!/usr/bin/env node
// Builds the Microsoft Teams app package (native-apps/teams) an admin uploads
// in the Teams admin centre: manifest.json filled in, and the two icons.
//
//   node scripts/teams-package.mjs --client <Entra client id> --domain embed.<domain> [--host teams] [--version 1.0.0]
//
// --domain has no default: the core install (nexus.gerege.net) runs no embed line, so the
// package must name a distribution's live one (e.g. embed.docarys.mn).
//
// docs/MINI_APPS.md «Microsoft Teams».
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    client: { type: "string" },
    domain: { type: "string" },
    host: { type: "string", default: "teams" },
    version: { type: "string", default: "1.0.0" },
  },
});
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(values.client ?? "")) {
  console.error("--client must be the Entra app registration's client id (a GUID)");
  process.exit(1);
}
if (!values.domain?.startsWith("embed.")) {
  console.error("--domain must be the embed line's address, embed.<domain>");
  process.exit(1);
}

const dir = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "native-apps", "teams");
const out = path.join(dir, "build");
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const manifest = readFileSync(path.join(dir, "manifest.template.json"), "utf8")
  .replaceAll("{{CLIENT_ID}}", values.client.toLowerCase())
  .replaceAll("{{DOMAIN}}", values.domain)
  .replaceAll("{{SITE}}", values.domain.replace(/^embed\./, ""))
  .replaceAll("{{HOST}}", encodeURIComponent(values.host))
  .replaceAll("{{VERSION}}", values.version);
JSON.parse(manifest); // a template edit that broke the JSON fails here, not in the admin centre
writeFileSync(path.join(out, "manifest.json"), manifest);
const zip = path.join(out, "gerege-nexus-teams.zip");
execFileSync("zip", ["-jq", zip, path.join(out, "manifest.json"), path.join(dir, "color.png"), path.join(dir, "outline.png")]);
console.log(zip);
