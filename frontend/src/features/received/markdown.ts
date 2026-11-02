/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Markdown an assistant sent, as HTML that is safe to put in the page: the
// assistant may be quoting a web page, so raw HTML is shown as text, a link
// goes only to http(s) or mailto, and an image is a link rather than a request
// to somebody else's server.

import { Marked, type Tokens } from "marked";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeHref = (href: string) => (/^(https?:|mailto:)/i.test(href.trim()) ? escape(href.trim()) : "");

const marked = new Marked({
  gfm: true,
  renderer: {
    html: (token: Tokens.HTML | Tokens.Tag) => escape(token.text),
    link(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, token: Tokens.Link) {
      const href = safeHref(token.href);
      const inner = this.parser.parseInline(token.tokens);
      return href ? `<a href="${href}" target="_blank" rel="noopener noreferrer nofollow">${inner}</a>` : inner;
    },
    image: (token: Tokens.Image) => {
      const href = safeHref(token.href);
      const text = escape(token.text || token.href);
      return href ? `<a href="${href}" target="_blank" rel="noopener noreferrer nofollow">${text}</a>` : text;
    },
  },
});

// Assistants open what they send with its title as a heading, which the page
// already draws above it: that first heading goes when it is (a part of) the title.
export function withoutTitle(markdown: string, title: string): string {
  const match = /^\s*#{1,2}[ \t]+(.+?)[ \t#]*(?:\r?\n|$)/.exec(markdown);
  if (!match) return markdown;
  const norm = (s: string) => s.replace(/[*_`]/g, "").trim().toLowerCase();
  const heading = norm(match[1]),
    name = norm(title);
  return heading && (name.startsWith(heading) || heading.startsWith(name)) ? markdown.slice(match[0].length) : markdown;
}

export function renderMarkdown(markdown: string): string {
  return marked.parse(markdown, { async: false }) as string;
}
