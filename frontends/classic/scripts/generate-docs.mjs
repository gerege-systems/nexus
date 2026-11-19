/**
 * Stage the repository's documentation for the docs app (app/docs, DOCS_HOST).
 *
 * The page list is docs/mkdocs/pages.mjs — the one place that decides what is
 * published, what it is called and which group it is in; this reads it rather
 * than keeping a second list. The Markdown lives at the repository root and in
 * docs/, outside frontend/, and the frontend image is built from frontend/ alone,
 * so the pages are copied in here: frontend/content/docs (gitignored) with a
 * manifest, and the images to public/docs/assets. CI runs this before building
 * the image; `npm run build` and `npm run dev` run it first (prebuild, predev).
 *
 * Links between documents are rewritten to the app's addresses (/docs/<slug>,
 * a translation /docs/<slug>/<lang>); a link to a file the site does not
 * publish goes to GitHub, where that file is.
 *
 *   node scripts/generate-docs.mjs            stage (fails without the sources)
 *   node scripts/generate-docs.mjs --if-source  stage when the sources are here,
 *                                              else keep what is staged (the image build)
 */
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.resolve(frontend, "..", "..");
const out = path.join(frontend, "content", "docs");
const assetsOut = path.join(frontend, "public", "docs", "assets");
const manifestFile = path.join(repo, "docs", "mkdocs", "pages.mjs");
const GITHUB = "https://github.com/gerege-systems/nexus/blob/main/";

// Translated copies of a page, as [slug, lang]. None: the docs are Mongolian only.
const TRANSLATION_OF = new Map();

const pageURL = (slug, lang) => `/docs/${slug}${lang ? `/${lang}` : ""}`;

export function rewriteLinks(markdown, fromSrc, bySource) {
  const fromDir = path.posix.dirname(fromSrc);
  const target = (raw, anchor = "") => {
    if (/^(https?:|mailto:|#|\/)/.test(raw)) return null;
    let resolved;
    try {
      resolved = path.posix.normalize(path.posix.join(fromDir, decodeURIComponent(raw)));
    } catch {
      return null;
    }
    const translated = TRANSLATION_OF.get(resolved);
    if (translated) return pageURL(translated[0], translated[1]) + anchor;
    if (/^docs\/assets\/.+\.(png|jpe?g|svg|webp|gif)$/i.test(resolved))
      return `/docs/assets/${resolved.slice("docs/assets/".length)}${anchor}`;
    const page = bySource.get(resolved);
    if (page) return pageURL(page.slug) + anchor;
    return GITHUB + resolved + anchor;
  };
  return markdown
    .replace(/\]\(([^)\s]+?)(#[^)]*)?\)/g, (whole, raw, anchor) => {
      const next = target(raw, anchor);
      return next ? `](${next})` : whole;
    })
    .replace(/(href|src)="([^"]+?)(#[^"]*)?"/g, (whole, attr, raw, anchor) => {
      const next = target(raw, anchor);
      return next ? `${attr}="${next}"` : whole;
    });
}

/**
 * What a page is about, for the door's cards: its first paragraph after the
 * title, its Markdown stripped, cut at a sentence near 150 characters.
 */
export function describe(markdown) {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => /^#\s/.test(line));
  const para = [];
  for (const line of lines.slice(start + 1)) {
    const text = line.trim();
    if (!text) {
      if (para.length) break;
      continue;
    }
    if (/^(#|>|\||<|---|```|- |\* |\d+\.|\[!|!\[)/.test(text) || /^\[[^\]]+\]\([^)]*\)\s*(·|$)/.test(text)) {
      if (para.length) break;
      continue;
    }
    para.push(text);
  }
  const plain = para
    .join(" ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= 150) return plain;
  const cut = plain.slice(0, 150);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("— "));
  return (stop > 60 ? cut.slice(0, stop + 1) : cut.replace(/\s\S*$/, "")).trim() + (stop > 60 ? "" : "…");
}

/**
 * What the search finds a page by besides its title: its headings and the
 * names it mentions in code (packages, files, settings), each once.
 */
export function keywords(markdown) {
  const body = markdown.replace(/```[\s\S]*?```/g, "");
  const headings = [...body.matchAll(/^#{2,4}\s+(.+)$/gm)].map((match) => match[1].replace(/[`*_]/g, ""));
  const code = [...body.matchAll(/`([^`\n]{2,48})`/g)].map((match) => match[1]);
  return [...new Set([...headings, ...code])].join(" ");
}

/** Minutes to read, at 200 words a minute. */
export const minutes = (markdown) =>
  Math.max(
    1,
    Math.round(
      markdown
        .replace(/```[\s\S]*?```/g, "")
        .split(/\s+/)
        .filter(Boolean).length / 200,
    ),
  );

/** The latest releases from CHANGELOG.md: version, date, and the first entry's title. */
export function releases(changelog, count = 4) {
  const out = [];
  const re = /^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})\n([\s\S]*?)(?=^## \[|$(?![\s\S]))/gm;
  let match;
  while ((match = re.exec(changelog)) && out.length < count) {
    const heading = /^### (?:\w+ — )?(.+?)(?: \(\d{4}-\d{2}-\d{2}\))?$/m.exec(match[3]);
    out.push({ version: match[1], date: match[2], title: heading ? heading[1].replace(/`/g, "").replace(/\*\*/g, "") : "" });
  }
  return out;
}

async function main() {
  const ifSource = process.argv.includes("--if-source");
  if (!existsSync(manifestFile)) {
    if (ifSource && existsSync(path.join(out, "manifest.json"))) return;
    // A copy of this frontend outside the core (a distribution's own): no
    // platform docs to stage, so the docs app starts empty.
    if (ifSource) {
      console.warn(`docs: ${path.relative(frontend, manifestFile)} is not here; the docs app is empty`);
      await mkdir(out, { recursive: true });
      await writeFile(path.join(out, "manifest.json"), JSON.stringify({ pages: [], releases: [] }));
      return;
    }
    console.error(`docs: ${path.relative(frontend, manifestFile)} is not here, and nothing is staged`);
    process.exit(1);
  }
  const { PAGES } = await import(manifestFile);
  const bySource = new Map(PAGES.map((page) => [page.src, page]));

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const pages = [];
  for (const page of PAGES) {
    const source = path.join(repo, page.src);
    if (!existsSync(source)) throw new Error(`docs: ${page.src} is listed in pages.mjs and missing`);
    const raw = await readFile(source, "utf8");
    const markdown = rewriteLinks(raw, page.src, bySource);
    const translated = TRANSLATION_OF.get(page.src);
    const file = translated ? `${translated[0]}.${translated[1]}.md` : `${page.slug}.md`;
    await writeFile(path.join(out, file), markdown);
    if (translated) {
      const base = pages.find((entry) => entry.slug === translated[0]);
      if (base) base.translations.push({ lang: translated[1], title: page.title, src: page.src });
      continue;
    }
    pages.push({
      slug: page.slug,
      title: page.title,
      group: page.group,
      src: page.src,
      translations: [],
      en: page.en ?? { title: page.title, summary: "", sub: "" },
      sub: page.sub ?? "",
      keywords: keywords(raw),
      tags: page.tags ?? [],
      related: page.related ?? [],
      facts: page.facts ?? [],
      fresh: !!page.fresh,
      description: page.summary ?? describe(raw),
      minutes: page.slug === "changelog" ? null : minutes(raw),
    });
  }
  const changelog = PAGES.find((page) => page.slug === "changelog");
  const latest = changelog ? releases(await readFile(path.join(repo, changelog.src), "utf8")) : [];
  await writeFile(path.join(out, "manifest.json"), JSON.stringify({ pages, releases: latest }, null, 2) + "\n");

  await rm(assetsOut, { recursive: true, force: true });
  if (existsSync(path.join(repo, "docs", "assets"))) {
    await mkdir(assetsOut, { recursive: true });
    await cp(path.join(repo, "docs", "assets"), assetsOut, { recursive: true, filter: (file) => !file.endsWith(".md") });
  }
  console.log(`docs: staged ${pages.length} pages to ${path.relative(frontend, out)}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
