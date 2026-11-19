import DocArticle from "@/features/docs/doc-article";
import { docsManifest } from "@/features/docs/docs";

export const dynamicParams = false;

/**
 * Every page in every language the site has. A page not translated into that
 * language is shown in Mongolian in that language's frame (DocArticle) — so the
 * MN / EN switch works on every page, and the old MkDocs addresses
 * (/en/identity/, which the edge sends here) land on the page.
 */
export function generateStaticParams() {
  const pages = docsManifest();
  // English always: the interface has two languages, and its frame is there
  // whether or not a page has been translated.
  const languages = [...new Set(["en", ...pages.flatMap((page) => page.translations.map((entry) => entry.lang))])];
  return pages.flatMap((page) => languages.map((lang) => ({ slug: page.slug, lang })));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; lang: string }> }) {
  const { slug, lang } = await params;
  const page = docsManifest().find((entry) => entry.slug === slug);
  return { title: lang === "en" ? page?.en.title : (page?.translations.find((entry) => entry.lang === lang)?.title ?? page?.en.title) };
}

export default async function TranslatedDocPage({ params }: { params: Promise<{ slug: string; lang: string }> }) {
  const { slug, lang } = await params;
  return <DocArticle slug={slug} lang={lang} />;
}
