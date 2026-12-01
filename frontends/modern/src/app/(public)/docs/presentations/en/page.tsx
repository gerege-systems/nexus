import DocsSite from "@/features/docs/docs-site";
import { docsNav, docsReleases } from "@/features/docs/docs";
import SlidesGallery from "@/features/slides/slides-gallery";

export const metadata = { title: "Presentations" };

export default function SlidesPageEnglish() {
  return (
    <DocsSite nav={docsNav()} releases={docsReleases()} english current="presentations">
      <SlidesGallery english />
    </DocsSite>
  );
}
