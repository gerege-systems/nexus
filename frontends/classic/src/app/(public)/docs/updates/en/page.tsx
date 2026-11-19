import DocsUpdates from "@/features/docs/docs-updates";
import { docsNav, docsReleases } from "@/features/docs/docs";

export const metadata = { title: "Updates" };

export default function DocsUpdatesPageEnglish() {
  return <DocsUpdates nav={docsNav()} releases={docsReleases()} english />;
}
