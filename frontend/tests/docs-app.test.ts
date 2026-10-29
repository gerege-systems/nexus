import { expect, test } from "vitest";


import { docHref, docsLanguage } from "@/components/docs/tones";
import { slugger } from "@/lib/docs";
import { keywords, rewriteLinks } from "../scripts/generate-docs.mjs";

const bySource = new Map([
  ["docs/OPERATIONS.md", { slug: "operations" }],
  ["DEVELOPMENT.md", { slug: "development" }],
]);

test("a link between documents becomes the app's address; a translation its language; the rest GitHub", () => {
  const out = rewriteLinks(
    "[ops](OPERATIONS.md#backups) [dev](../DEVELOPMENT.md) <a href=\"README_EN.md\">EN</a> ![](assets/icons/flag-en.png) [x](../backend/go.mod) [web](https://example.test)",
    "docs/README.md",
    bySource,
  );
  expect(out).toContain("](/docs/operations#backups)");
  expect(out).toContain("](/docs/development)");
  expect(out).toContain('href="/docs/index/en"');
  expect(out).toContain("](/docs/assets/icons/flag-en.png)");
  expect(out).toContain("](https://github.com/gerege-systems/nexus-gerege-private/blob/main/backend/go.mod)");
  expect(out).toContain("](https://example.test)");
});

test("heading anchors are GitHub's, Cyrillic kept and repeats numbered", () => {
  const slug = slugger();
  expect(slug("Харагдацыг тохируулах (theme)")).toBe("харагдацыг-тохируулах-theme");
  expect(slug("Release ба deploy")).toBe("release-ба-deploy");
  expect(slug("Release ба deploy")).toBe("release-ба-deploy-1");
});

test("the language is in the address: /docs/<page> Mongolian, /docs/<page>/en and /docs/en English", () => {
  expect(docsLanguage("/docs/en")).toEqual({ slug: undefined, lang: "en", english: true });
  expect(docsLanguage("/docs/identity")).toEqual({ slug: "identity", lang: undefined, english: false });
  expect(docsLanguage("/docs/identity/en")).toEqual({ slug: "identity", lang: "en", english: true });
  expect(docsLanguage("/docs/index/ar")).toEqual({ slug: "index", lang: "ar", english: true });
  expect(docHref("identity", true)).toBe("/docs/identity/en");
  expect(docHref("identity", false)).toBe("/docs/identity");
});

test("a page is found by its headings and the names it mentions in code, not by its code blocks", () => {
  const found = keywords("# Title\n\n## Гурван schema\n\nUses `internal/kernel/dbguard` and `dbguard`.\n\n```sh\ngo run ./cmd/secret\n```\n");
  expect(found).toContain("Гурван schema");
  expect(found).toContain("internal/kernel/dbguard");
  expect(found).not.toContain("cmd/secret");
  expect(found).not.toContain("Title");
});
