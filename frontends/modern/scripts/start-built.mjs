#!/usr/bin/env node
/**
 * Run the production build the way the image does.
 *
 * `output: "standalone"` (next.config.ts) writes a self-contained server to
 * .next/standalone, and `next start` refuses to serve that layout. The server
 * expects the static assets and public/ beside it — the Dockerfile copies them
 * in; this does the same for the smoke test and the end-to-end suite, so both
 * exercise the server that actually ships.
 *
 *   node scripts/start-built.mjs <port>
 */

import { cpSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const standalone = join(root, ".next", "standalone");

if (!existsSync(join(standalone, "server.js"))) {
  console.error("no standalone build at .next/standalone — run `next build` first");
  process.exit(1);
}

cpSync(join(root, ".next", "static"), join(standalone, ".next", "static"), { recursive: true });
cpSync(join(root, "public"), join(standalone, "public"), { recursive: true });

const port = process.argv[2] || process.env.PORT || "3000";
const child = spawn(process.execPath, ["server.js"], {
  cwd: standalone,
  env: { ...process.env, PORT: String(port), HOSTNAME: "::" },
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
