import DocsSite from "@/features/docs/docs-site";
import { docsNav, docsReleases } from "@/features/docs/docs";
import SlidesGallery from "@/features/slides/slides-gallery";

export const metadata = { title: "Танилцуулгууд" };

/** The gallery sits in the docs site's frame; a deck (/docs/presentations/<deck>) opens full screen. */
export default function SlidesPage() {
  return (
    <DocsSite nav={docsNav()} releases={docsReleases()} english={false} current="presentations">
      <SlidesGallery />
    </DocsSite>
  );
}
