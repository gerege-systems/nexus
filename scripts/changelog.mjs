#!/usr/bin/env node
/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Unreleased changelog entries live one file per change in `changelog.d/`.
 *
 *   node scripts/changelog.mjs collect        # fragments → CHANGELOG.md [Unreleased], fragments removed
 *   node scripts/changelog.mjs guard <base> <n>  # CI: CHANGELOG.md and fragment count of the target branch
 *
 * Why: every pull request used to write at the top of `## [Unreleased]`, so any
 * two open at once conflicted in CHANGELOG.md and the one merged second had to
 * be resolved by hand and sent through CI again — on 2026-09-25 one pull
 * request went round that loop three times. A file per change never shares a
 * line with another one.
 *
 * `collect` puts the newest first (fragment names start with the date), turns
 * `../` links — relative to `changelog.d/` — into links relative to the root,
 * and deletes the fragments it moved. Run it in the release commit — the last
 * commit of the feature pull request, which also adds the `## [X.Y.Z]` heading
 * and moves PlatformVersion; never in a pull request of its own (DEVELOPMENT.md,
 * changelog.d/README.md). `release.yml` reads the notes out of CHANGELOG.md.
 *
 * `guard` fails when a pull request writes into `## [Unreleased]` directly,
 * unless it is a collecting one (it leaves fewer fragments than it found). A
 * release commit puts what it collected under its own heading, so it leaves
 * `## [Unreleased]` as empty as it found it and passes either way. Released
 * sections stay editable: fixing a dead link in 1.15.0 is not a new entry.
 */
import { readFile, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHANGELOG = path.join(ROOT, "CHANGELOG.md");
const FRAGMENTS = path.join(ROOT, "changelog.d");
const HEADING = "## [Unreleased]";

/** The body of `## [Unreleased]`, up to the next release heading. */
function unreleased(text) {
  // The heading as a line of its own: the preamble names it in backticks.
  const m = /^## \[Unreleased\][ \t]*$/m.exec(text);
  if (!m) throw new Error(`CHANGELOG.md has no "${HEADING}" heading`);
  const bodyStart = m.index + m[0].length;
  const next = text.indexOf("\n## [", bodyStart);
  return { bodyStart, bodyEnd: next < 0 ? text.length : next + 1 };
}

async function fragments() {
  const names = (await readdir(FRAGMENTS)).filter((n) => n.endsWith(".md") && n !== "README.md");
  return names.sort().reverse(); // YYYY-MM-DD-… → newest first
}

async function collect() {
  const names = await fragments();
  if (names.length === 0) {
    console.log("changelog.d/ has no fragments; nothing to collect");
    return;
  }
  const bodies = [];
  for (const n of names) {
    const body = (await readFile(path.join(FRAGMENTS, n), "utf8")).trim();
    if (!body.startsWith("### ")) throw new Error(`changelog.d/${n} must start with a "### " heading`);
    bodies.push(body.replace(/\]\(\.\.\//g, "]("));
  }
  const text = await readFile(CHANGELOG, "utf8");
  const { bodyStart } = unreleased(text);
  const out = text.slice(0, bodyStart) + "\n\n" + bodies.join("\n\n") + "\n" + text.slice(bodyStart).replace(/^\n+/, "\n");
  await writeFile(CHANGELOG, out);
  for (const n of names) await unlink(path.join(FRAGMENTS, n));
  console.log(`collected ${names.length} fragment(s) into CHANGELOG.md`);
}

async function guard(basePath, baseFragments) {
  if (!basePath || !/^\d+$/.test(baseFragments ?? "")) {
    throw new Error("usage: changelog.mjs guard <target branch CHANGELOG.md> <target branch fragment count>");
  }
  const [base, head] = await Promise.all([readFile(basePath, "utf8"), readFile(CHANGELOG, "utf8")]);
  const section = (t) => {
    const { bodyStart, bodyEnd } = unreleased(t);
    return t.slice(bodyStart, bodyEnd).trim();
  };
  if (section(base) === section(head)) return;
  // Writing [Unreleased] is only the collecting pull request's job, and that
  // one removes fragments. Counting the head alone is not enough: right after
  // a collect there are none, and a direct edit would pass.
  if ((await fragments()).length < Number(baseFragments)) return;
  console.error(
    "::error file=CHANGELOG.md::This pull request writes into ## [Unreleased]. " +
      "Write the entry as changelog.d/<YYYY-MM-DD>-<topic>.md instead (see changelog.d/README.md) — " +
      "one file per change, so open pull requests stop conflicting in CHANGELOG.md.",
  );
  process.exit(1);
}

const [cmd, ...args] = process.argv.slice(2);
try {
  if (cmd === "collect") await collect();
  else if (cmd === "guard") await guard(...args);
  else throw new Error("usage: changelog.mjs collect | guard <base CHANGELOG.md> <base fragment count>");
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
