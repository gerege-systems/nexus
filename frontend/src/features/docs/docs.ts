import { readFileSync } from "node:fs";
import path from "node:path";
import { Marked, type Tokens } from "marked";

/**
 * The docs app's pages (app/docs), read from what scripts/generate-docs.mjs
 * staged. Read at build time only: every page is generated statically, so the
 * running server never opens these files.
 *
 * The Markdown is the repository's own and its raw HTML (the language row, the
 * flag images) is kept, which is why it is rendered without a sanitiser: nothing
 * here is anybody's input but the repository's.
 */

const ROOT = path.join(process.cwd(), "content", "docs");

/** Where a page's Markdown is, to read and to edit. */
export const GITHUB_REPO = "https://github.com/gerege-systems/nexus";

export interface DocTranslation {
  lang: string;
  title: string;
  rtl: boolean;
  src: string;
}
export interface DocPage {
  slug: string;
  title: string;
  group: string;
  src: string;
  translations: DocTranslation[];
  en: { title: string; summary: string; sub: string };
  sub: string;
  keywords: string;
  tags: string[];
  related: string[];
  facts: DocFact[];
  fresh: boolean;
  description: string;
  minutes: number | null;
}
export interface DocFact {
  n: string;
  label: string;
  labelEn: string;
  note: string;
}
export interface DocRelease {
  version: string;
  date: string;
  title: string;
}
export interface DocHeading {
  id: string;
  text: string;
  depth: 2 | 3;
}

function manifest(): { pages: DocPage[]; releases: DocRelease[] } {
  return JSON.parse(readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
}

export function docsManifest(): DocPage[] {
  return manifest().pages;
}

/** The latest releases, from CHANGELOG.md. */
export function docsReleases(): DocRelease[] {
  return manifest().releases ?? [];
}

/** The pages in their groups, in the manifest's order. */
export function docsNav(): { group: string; pages: DocPage[] }[] {
  const groups: { group: string; pages: DocPage[] }[] = [];
  for (const page of docsManifest()) {
    let group = groups.find((entry) => entry.group === page.group);
    if (!group) groups.push((group = { group: page.group, pages: [] }));
    group.pages.push(page);
  }
  return groups;
}

/**
 * GitHub's heading anchors, so a link written for the repository
 * (#харагдацыг-тохируулах-theme) lands on the same heading here: lower case,
 * punctuation dropped (letters of any script kept), spaces to hyphens, and a
 * repeat numbered.
 */
export function slugger() {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base = text
      .toLowerCase()
      .trim()
      .replace(/<[^>]+>/g, "")
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/\s/g, "-");
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count ? `${base}-${count}` : base;
  };
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * A callout's kind, from GitHub's alert syntax (> [!NOTE]) or a quote that
 * opens with a bold label (> **Анхаар:** …): its colour and the label shown.
 */
const ALERTS: Record<string, [string, string]> = {
  NOTE: ["tone-blue", "Тэмдэглэл"],
  TIP: ["tone-teal", "Зөвлөмж"],
  IMPORTANT: ["tone-violet", "Чухал"],
  WARNING: ["tone-amber", "Анхаар"],
  CAUTION: ["tone-red", "Аюул"],
};
function calloutTone(label: string): string {
  if (/анхаар|warning|caution/i.test(label)) return "tone-amber";
  if (/аюул|danger|security/i.test(label)) return "tone-red";
  if (/үр дүн|зөвлөмж|tip|result/i.test(label)) return "tone-teal";
  return "tone-blue";
}
const CALLOUT_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 8h.01M11 12h1v5h1"/></svg>';

/** One page as HTML, with its h2/h3 for the "on this page" list. */
export function renderDoc(slug: string, lang?: string): { html: string; headings: DocHeading[] } {
  const markdown = readFileSync(path.join(ROOT, lang ? `${slug}.${lang}.md` : `${slug}.md`), "utf8");
  const slug_ = slugger();
  const headings: DocHeading[] = [];
  // The page's own # title is dropped: the article's header draws it, with the group and the meta line.
  let titled = false;
  // Sections are numbered, as the design's article is: 01, 02, …
  let section = 0;
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading(this: { parser: { parseInline: (tokens: Tokens.Generic[]) => string } }, token: Tokens.Heading) {
        if (token.depth === 1 && !titled) {
          titled = true;
          return "";
        }
        const inner = this.parser.parseInline(token.tokens);
        const id = slug_(token.text);
        if (token.depth === 2 || token.depth === 3) headings.push({ id, text: inner.replace(/<[^>]+>/g, ""), depth: token.depth });
        const number = token.depth === 2 ? `<span class="no">${String(++section).padStart(2, "0")}</span>` : "";
        return `<h${token.depth} id="${id}"><a class="doc-anchor" href="#${id}" aria-hidden="true">#</a>${number}${inner}</h${token.depth}>\n`;
      },
      // GitHub's own chrome — the row of flags to the translations, the version badges —
      // is what the article's header already shows here, so it is left out.
      html({ text }: Tokens.HTML | Tokens.Tag) {
        return /docs\/assets\/icons\/flag-|\/flag-[a-z]{2}\.png/.test(text) ? "" : false;
      },
      paragraph(this: { parser: { parseInline: (tokens: Tokens.Generic[]) => string } }, { raw, tokens }: Tokens.Paragraph) {
        if (/^(\s*\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)\s*)+$/.test(raw)) return "";
        if (/flag-[a-z]{2}\.png/.test(raw)) return "";
        // A row of links between documents (`[Баримтын төв](README.md) · [Танилт](IDENTITY.md)`) is
        // GitHub's way round; here the header's «Холбоотой» and the side menu are.
        if (/^\s*\[[^\]]+\]\([^)]*\)(\s*·\s*\[[^\]]+\]\([^)]*\))+\s*$/.test(raw)) return "";
        return `<p>${this.parser.parseInline(tokens)}</p>\n`;
      },
      // A ```mermaid block stays its source, for src/features/docs/Mermaid to draw
      // in the browser — the same block GitHub draws, so the file reads the same there.
      // Any other block is the design's code card: its language over numbered lines
      // and a copy button (wired in the browser by src/features/docs/DocEnhance).
      code({ text, lang }: Tokens.Code) {
        if (lang === "mermaid") return `<pre class="mermaid">${escape(text)}</pre>\n`;
        const lines = text
          .replace(/\n$/, "")
          .split("\n")
          .map((line, index) => `<span class="ln"><i aria-hidden="true">${index + 1}</i><span>${escape(line) || " "}</span></span>`)
          .join("");
        return `<div class="doc-cb"><div class="cbh"><code>${escape(lang || "text")}</code><button type="button" data-copy></button></div><pre><code>${lines}</code></pre></div>\n`;
      },
      blockquote(this: { parser: { parse: (tokens: Tokens.Generic[]) => string } }, { tokens, text }: Tokens.Blockquote) {
        let body = this.parser.parse(tokens);
        let tone = "tone-blue";
        let label = "";
        const alert = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/.exec(text.trim());
        if (alert) {
          [tone, label] = ALERTS[alert[1]];
          body = body.replace(/^<p>\[!\w+\]\s*/, "<p>");
        } else {
          const bold = /^<p><strong>([^<]{1,60}?):?<\/strong>:?\s*/.exec(body);
          if (bold) {
            label = bold[1].replace(/:$/, "");
            tone = calloutTone(label);
            body = body.slice(bold[0].length).replace(/^/, "<p>");
          }
        }
        return `<div class="doc-ad ${tone}"><span class="ai">${CALLOUT_ICON}</span><div>${label ? `<b>${label}</b>` : ""}${body}</div></div>\n`;
      },
      table(this: { parser: { parseInline: (tokens: Tokens.Generic[]) => string } }, token: Tokens.Table) {
        const cell = (c: Tokens.TableCell, tag: "th" | "td") =>
          `<${tag}${c.align ? ` style="text-align:${c.align}"` : ""}>${this.parser.parseInline(c.tokens)}</${tag}>`;
        const head = `<tr>${token.header.map((c) => cell(c, "th")).join("")}</tr>`;
        const rows = token.rows.map((row) => `<tr>${row.map((c) => cell(c, "td")).join("")}</tr>`).join("");
        // A key–value table written with an empty header row has no header to draw.
        const blank = token.header.every((c) => !c.text.trim());
        return `<div class="doc-tw"><table>${blank ? "" : `<thead>${head}</thead>`}<tbody>${rows}</tbody></table></div>\n`;
      },
      // Inline code may break after "_", "/" or "." — the seams of a variable, a path, a
      // host — so a long name wraps in a table column instead of widening it; never mid-word.
      codespan({ text }: Tokens.Codespan) {
        const seams = text.length > 14 ? text.replace(/([_/.])(?=[^_/.])/g, "$1\u200b") : text;
        return `<code>${seams.split("\u200b").map(escape).join("<wbr>")}</code>`;
      },
      link(this: { parser: { parseInline: (tokens: Tokens.Generic[]) => string } }, { href, title, tokens }: Tokens.Link) {
        const text = this.parser.parseInline(tokens);
        const external = /^https?:/.test(href);
        return `<a href="${href}"${title ? ` title="${title}"` : ""}${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${text}</a>`;
      },
    },
  });
  return { html: marked.parse(markdown, { async: false }) as string, headings };
}
