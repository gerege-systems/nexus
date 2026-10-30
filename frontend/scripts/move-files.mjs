#!/usr/bin/env node
// Moves frontend files and rewrites every import that points at them.
//
//   node scripts/move-files.mjs <map.json>
//
// map.json: { "aliasBefore": { "@/": "" }, "aliasAfter": { "@/": "src/" },
//             "moves": [["components/home", "src/features/home"], ["app", "src/app", { "kebab": false }]] }
//
// A directory entry moves every file under it; names are kebab-cased unless
// the entry says { "kebab": false }. Next's reserved file names, route groups
// "(x)" and dynamic segments "[x]" keep their names. Every *.ts, *.tsx, *.mjs,
// *.js and *.css file then has its import specifiers re-pointed: an alias stays
// an alias, a relative path stays relative, and an extension or an index
// omitted in the source stays omitted. The type checker and the build are the
// proof; this only has to be right about paths.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RESERVED = new Set([
  "page",
  "layout",
  "route",
  "error",
  "not-found",
  "global-error",
  "loading",
  "template",
  "default",
  "manifest",
  "providers",
  "opengraph-image",
  "twitter-image",
  "icon",
  "apple-icon",
  "sitemap",
  "robots",
]);
const EXTS = [".ts", ".tsx", ".mjs", ".js", ".css"];
const SOURCE = /\.(ts|tsx|mjs|js|css)$/;

/** kebab-cases one file or directory name; a dot-separated suffix (".generated") is kept. */
export function kebab(name) {
  if (/^[([]/.test(name)) return name;
  const [stem, ...rest] = name.split(".");
  if (RESERVED.has(stem)) return name;
  const out = stem
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
  return [out, ...rest].join(".");
}

function walk(root, dir) {
  const out = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = posix.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(root, rel));
    else out.push(rel);
  }
  return out;
}

/** Expands a map of [from, to, options?] into file moves; refuses a target that collides. */
export function planMoves(root, map) {
  const moves = [];
  for (const [from, to, options = {}] of map) {
    const name = options.kebab === false ? (s) => s : kebab;
    if (statSync(join(root, from)).isDirectory()) {
      for (const file of walk(root, from).sort()) {
        const rel = posix.relative(from, file).split("/").map(name).join("/");
        moves.push({ from: file, to: posix.join(to, rel) });
      }
    } else {
      moves.push({ from, to });
    }
  }
  const sources = new Set(moves.map((m) => m.from.toLowerCase()));
  // An import written without its extension cannot tell x.ts from x.tsx.
  const stems = new Map();
  for (const move of moves) {
    const stem = move.to.toLowerCase().replace(/\.(ts|tsx|mjs|js)$/, "");
    if (stem !== move.to.toLowerCase() && stems.has(stem)) throw new Error(`${move.from} and ${stems.get(stem)} collide at ${stem}.*`);
    stems.set(stem, move.from);
  }
  const seen = new Map();
  for (const move of moves) {
    const key = move.to.toLowerCase();
    if (seen.has(key)) throw new Error(`${move.from} and ${seen.get(key)} collide at ${move.to}`);
    seen.set(key, move.from);
    if (existsSync(join(root, move.to)) && !sources.has(key) && move.to.toLowerCase() !== move.from.toLowerCase()) {
      throw new Error(`${move.from} would collide with ${move.to}, which already exists`);
    }
    // macOS answers existsSync case-insensitively: look at the real names.
    const dir = join(root, dirname(move.to));
    if (existsSync(dir)) {
      for (const entry of readdirSync(dir)) {
        const there = posix.join(dirname(move.to), entry);
        const stem = (p) => p.toLowerCase().replace(/\.(ts|tsx|mjs|js)$/, "");
        const sameStem = /\.(ts|tsx|mjs|js)$/.test(there) && /\.(ts|tsx|mjs|js)$/.test(move.to) && stem(there) === stem(move.to);
        if ((there.toLowerCase() === key || sameStem) && there !== move.to && !sources.has(there.toLowerCase())) {
          throw new Error(`${move.from} would collide with ${there}`);
        }
      }
    }
  }
  return moves;
}

// Specifiers in import/export/require/vi.mock/dynamic import, and CSS @import/url().
const JS_SPECIFIER =
  /(\bfrom\s*|\bimport\s*\(?\s*|\brequire\(\s*|\bvi\.(?:mock|doMock|importActual)(?:<[^>]*>)?\(\s*)(['"])((?:@\/|\.\.?\/)[^'"]*)\2/g;
const CSS_SPECIFIER = /(@import\s+(?:url\()?\s*|@source\s+|url\(\s*)(['"]?)(\.\.?\/[^'")\s;]+)\2/g;

function resolveIn(path, files) {
  if (files.has(path)) return { file: path, written: "file" };
  for (const ext of EXTS) if (files.has(path + ext)) return { file: path + ext, written: "noext" };
  for (const ext of EXTS) if (files.has(`${path}/index${ext}`)) return { file: `${path}/index${ext}`, written: "dir" };
  return null;
}

function longestAlias(aliases, specifierOrPath, byPrefix) {
  let best = null;
  for (const [alias, dir] of Object.entries(aliases)) {
    const key = byPrefix === "alias" ? alias : dir;
    if (specifierOrPath.startsWith(key) && (!best || key.length > best[byPrefix === "alias" ? 0 : 1].length)) best = [alias, dir];
  }
  return best;
}

/** Re-points the specifiers in one file's source after the moves. Paths are relative to the frontend root. */
export function rewriteSpecifiers(source, fileFrom, fileTo, moves, { oldFiles, aliasBefore, aliasAfter, root }) {
  const target = new Map(moves.map((m) => [m.from, m.to]));
  const rewrite = (specifier) => {
    let base;
    const isAlias = specifier.startsWith("@/");
    if (isAlias) {
      const hit = longestAlias(aliasBefore, specifier, "alias");
      if (!hit) return specifier;
      base = hit[1] + specifier.slice(hit[0].length);
    } else {
      base = posix.normalize(posix.join(posix.dirname(fileFrom), specifier));
    }
    // A relative path to something no move touches and that is not a source
    // file (a node_modules directory for @source) still has to follow the
    // file it is written in.
    const resolved =
      resolveIn(base, oldFiles) ?? (!isAlias && root && existsSync(join(root, base)) ? { file: base, written: "file" } : null);
    if (!resolved) return specifier;
    const newFile = target.get(resolved.file) ?? resolved.file;
    let path = newFile;
    if (resolved.written === "noext") path = newFile.replace(/\.(ts|tsx|mjs|js|css)$/, "");
    if (resolved.written === "dir")
      path = /^index\.\w+$/.test(posix.basename(newFile)) ? posix.dirname(newFile) : newFile.replace(/\.(ts|tsx|mjs|js|css)$/, "");
    if (isAlias) {
      const hit = longestAlias(aliasAfter, path, "dir");
      if (!hit) return specifier;
      return hit[0] + path.slice(hit[1].length);
    }
    let rel = posix.relative(posix.dirname(fileTo), path);
    if (!rel.startsWith("../")) rel = `./${rel}`;
    return rel;
  };
  const css = fileFrom.endsWith(".css");
  return source.replace(css ? CSS_SPECIFIER : JS_SPECIFIER, (all, lead, quote, specifier) => {
    const next = rewrite(specifier);
    return next === specifier ? all : `${lead}${quote}${next}${quote}`;
  });
}

function main(mapFile) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const { aliasBefore, aliasAfter, moves: map } = JSON.parse(readFileSync(mapFile, "utf8"));
  const moves = planMoves(root, map);
  const skip = new Set(["node_modules", ".next", "public", "content"]);
  const all = walk(root, ".")
    .map((f) => posix.normalize(f))
    .filter((f) => !skip.has(f.split("/")[0]));
  const oldFiles = new Set(all);
  // The codemod and its test hold specifiers as data, not imports.
  const own = new Set(["scripts/move-files.mjs", "tests/move-files.test.mjs"]);
  const sources = all.filter((f) => SOURCE.test(f) && !own.has(f));
  const target = new Map(moves.map((m) => [m.from, m.to]));
  // Rewrite first, in place, then move: each file's content is computed against the old tree.
  let changed = 0;
  for (const file of sources) {
    const text = readFileSync(join(root, file), "utf8");
    const next = rewriteSpecifiers(text, file, target.get(file) ?? file, moves, { oldFiles, aliasBefore, aliasAfter, root });
    if (next !== text) {
      writeFileSync(join(root, file), next);
      changed++;
    }
  }
  for (const { from, to } of moves) {
    execFileSync("mkdir", ["-p", dirname(join(root, to))]);
    if (from.toLowerCase() === to.toLowerCase()) {
      execFileSync("git", ["mv", from, `${to}.moving`], { cwd: root });
      execFileSync("git", ["mv", `${to}.moving`, to], { cwd: root });
    } else {
      execFileSync("git", ["mv", from, to], { cwd: root });
    }
  }
  // git mv leaves the emptied directories behind, and an empty app/ at the
  // root is still the one Next picks over src/app.
  const prune = (dir) => {
    const full = join(root, dir);
    if (!existsSync(full) || !statSync(full).isDirectory()) return;
    for (const entry of readdirSync(full)) prune(posix.join(dir, entry));
    if (readdirSync(full).length === 0) rmdirSync(full);
  };
  for (const [from] of map) prune(from);
  for (const { from } of moves) prune(posix.dirname(from));
  console.log(`moved ${moves.length} files, rewrote ${changed}`);
}

if (process.argv[1] && relative(process.argv[1], fileURLToPath(import.meta.url)) === "") main(process.argv[2]);
