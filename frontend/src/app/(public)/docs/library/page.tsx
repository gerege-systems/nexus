import DocsLibrary from "@/features/docs/docs-library";
import { docsNav, docsReleases } from "@/features/docs/docs";

export const metadata = { title: "Баримтын сан" };

export default function DocsLibraryPage() {
  return <DocsLibrary nav={docsNav()} releases={docsReleases()} />;
}
