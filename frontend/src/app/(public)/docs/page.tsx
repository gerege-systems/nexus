import DocsLanding from "@/components/docs/DocsLanding";
import { docsNav, docsReleases } from "@/lib/docs";

export const metadata = { title: "Баримт бичиг" };

/** The docs app's door: search, where to start, every document by group, what changed. */
export default function DocsHome() {
  return <DocsLanding nav={docsNav()} releases={docsReleases()} />;
}
