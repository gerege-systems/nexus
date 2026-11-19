import DocsStart from "@/features/docs/docs-start";
import { docsNav, docsReleases } from "@/features/docs/docs";

export const metadata = { title: "Хаанаас эхлэх" };

export default function DocsStartPage() {
  return <DocsStart nav={docsNav()} releases={docsReleases()} />;
}
