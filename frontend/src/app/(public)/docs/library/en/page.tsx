import DocsLibrary from "@/features/docs/docs-library";
import { docsNav, docsReleases } from "@/features/docs/docs";

export const metadata = { title: "Library" };

export default function DocsLibraryPageEnglish() {
  return <DocsLibrary nav={docsNav()} releases={docsReleases()} english />;
}
