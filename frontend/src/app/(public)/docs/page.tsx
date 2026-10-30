import DocsLanding from "@/features/docs/docs-landing";
import { docsNav, docsReleases } from "@/features/docs/docs";

export const metadata = { title: "Баримт бичиг" };

/** The docs app's door: search, where to start, every document by group, what changed. */
export default function DocsHome() {
  return <DocsLanding nav={docsNav()} releases={docsReleases()} />;
}
