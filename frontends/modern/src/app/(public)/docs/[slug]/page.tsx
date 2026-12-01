import DocArticle from "@/features/docs/doc-article";
import { docsManifest } from "@/features/docs/docs";

export const dynamicParams = false;

export function generateStaticParams() {
  return docsManifest().map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: docsManifest().find((page) => page.slug === slug)?.title };
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <DocArticle slug={slug} />;
}
