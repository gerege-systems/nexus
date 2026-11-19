import DocsShell from "@/features/docs/docs-shell";
import { GITHUB_REPO, docsNav } from "@/features/docs/docs";
import "./docs.css";

/**
 * The docs app (docs.*): the repository's documentation in the console's
 * design, open to everybody — no session, no sign-in. The host is DOCS_HOST,
 * gated by proxy.ts as the console's other apps are; the pages are generated
 * at build time from what scripts/generate-docs.mjs staged, so nothing here
 * reads a request.
 */
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="cp-root min-h-dvh">
      <DocsShell
        repo={GITHUB_REPO}
        nav={docsNav().map(({ group, pages }) => ({
          group,
          pages: pages.map(({ slug, title, en, sub, minutes, src, fresh, description, tags, keywords }) => ({
            slug,
            title,
            titleEn: en.title,
            sub,
            subEn: en.sub,
            minutes,
            src,
            fresh,
            // What the search looks through besides the title: what the page is about, its sections and code names.
            keywords: [description, en.summary, ...tags, keywords].join(" "),
          })),
        }))}
      >
        {children}
      </DocsShell>
    </div>
  );
}
