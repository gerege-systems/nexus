import DocsLanding from "@/features/docs/docs-landing";
import { docsNav, docsReleases } from "@/features/docs/docs";

export const metadata = { title: "Documentation" };

/** The door in English: /docs/en. */
export default function DocsHomeEnglish() {
  return <DocsLanding nav={docsNav()} releases={docsReleases()} english />;
}
