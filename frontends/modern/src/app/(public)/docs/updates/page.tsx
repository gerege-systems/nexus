import DocsUpdates from "@/features/docs/docs-updates";
import { docsNav, docsReleases } from "@/features/docs/docs";

export const metadata = { title: "Шинэчлэл" };

export default function DocsUpdatesPage() {
  return <DocsUpdates nav={docsNav()} releases={docsReleases()} />;
}
