import DocsStart from "@/features/docs/docs-start";
import { docsNav, docsReleases } from "@/features/docs/docs";

export const metadata = { title: "Where to start" };

export default function DocsStartPageEnglish() {
  return <DocsStart nav={docsNav()} releases={docsReleases()} english />;
}
