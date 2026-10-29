import DocsLanding from "@/components/docs/DocsLanding";
import { docsNav, docsReleases } from "@/lib/docs";

export const metadata = { title: "Documentation" };

/** The door in English: /docs/en. */
export default function DocsHomeEnglish() {
  return <DocsLanding nav={docsNav()} releases={docsReleases()} english />;
}
