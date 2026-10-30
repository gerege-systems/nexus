import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Database, Route, Server, Workflow } from "lucide-react";

import DocEnhance from "@/features/docs/doc-enhance";
import DocFeedback from "@/features/docs/doc-feedback";
import DocToc from "@/features/docs/doc-toc";
import DocsIndex from "@/features/docs/docs-index";
import Mermaid from "@/features/docs/mermaid";
import { docHref, groupOf } from "@/features/docs/tones";
import { GITHUB_REPO, docsManifest, renderDoc, type DocPage } from "@/features/docs/docs";

// The UI library's cn() is client-only; these server components only join a tone to fixed classes.
const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(" ");

const LANGUAGE: Record<string, string> = {
  mn: "Монгол",
  en: "English",
  ar: "العربية",
  zh: "中文",
  fr: "Français",
  ru: "Русский",
  es: "Español",
};
const FACT_ICONS = [Server, Workflow, Route, Database];
const FACT_TONES = ["tone-violet", "tone-teal", "tone-amber", "tone-blue"];

/**
 * One page, from the «баримтын хуудас» design: where it sits, its group, the
 * title and its meta line, what it relates to and its figures, the article,
 * whether it helped, and the pages either side. Баримтын индекс draws the
 * library as cards under its own introduction (DocsIndex).
 */
export default function DocArticle({ slug, lang }: { slug: string; lang?: string }) {
  const pages = docsManifest();
  const index = pages.findIndex((entry) => entry.slug === slug);
  const page = pages[index];
  if (!page) notFound();
  // A page not yet translated into this language is read in Mongolian, in the
  // language's frame, and says so — not a 404, and not a jump out of English.
  const translation = lang ? page.translations.find((entry) => entry.lang === lang) : undefined;
  const untranslated = !!lang && !translation;
  const english = !!lang && lang !== "mn";
  const rendered = renderDoc(slug, translation ? lang : undefined);
  // Read in English, a link to another page stays in English (/docs/<page>/en).
  let html = lang === "en" ? rendered.html.replace(/href="\/docs\/([a-z0-9-]+)(#[^"]*)?"/g, 'href="/docs/$1/en$2"') : rendered.html;
  let headings = rendered.headings;
  const isIndex = slug === "documents";
  if (isIndex) {
    // The index's own tables are what the cards below draw; its introduction stays.
    const cut = html.search(/<h2[\s>]/);
    if (cut > 0) html = html.slice(0, cut);
    headings = [];
  }
  // The page's first paragraph is its lede, under the title — before what it relates to and its figures.
  const first = /^<p>[\s\S]*?<\/p>\n?/.exec(html);
  const lede = first ? first[0] : "";
  if (lede) html = html.slice(lede.length);
  const { tone, Icon } = groupOf(page.group);
  const src = translation?.src ?? page.src;
  const edit = `${GITHUB_REPO}/edit/main/${src}`;
  const title = (entry: DocPage) => (english ? entry.en.title : entry.title);
  const sub = (entry: DocPage) => (english ? entry.en.sub : entry.sub);
  const group = (name: string) => (english ? groupOf(name).en : name);
  const min = english ? "min" : "мин";
  const [prev, next] = [pages[index - 1], pages[index + 1]];
  const related = page.related.map((other) => pages.find((entry) => entry.slug === other)).filter((entry): entry is DocPage => !!entry);
  const languages =
    page.translations.length > 0
      ? [
          { lang: "mn", href: `/docs/${slug}` },
          ...page.translations.map((entry) => ({ lang: entry.lang, href: `/docs/${slug}/${entry.lang}` })),
        ]
      : [];

  return (
    <div className="grid min-h-full grid-cols-[minmax(0,1fr)_260px] bg-card max-xl:grid-cols-[minmax(0,1fr)]">
      <article
        className="w-full min-w-0 px-14 pt-8 pb-16 max-lg:px-6 max-sm:px-4"
        dir={translation?.rtl ? "rtl" : undefined}
        lang={translation ? lang : english ? "en" : "mn"}
      >
        <nav
          aria-label={english ? "Breadcrumb" : "Зам"}
          className="flex items-center gap-2 text-[13px] font-semibold text-subtle"
          dir="ltr"
        >
          <Link href={english ? "/docs/en" : "/docs"} className="text-subtle no-underline hover:text-accent">
            {english ? "Home" : "Нүүр"}
          </Link>
          <span aria-hidden>/</span>
          <span>{group(page.group)}</span>
          <span aria-hidden>/</span>
          <b className="truncate text-foreground" aria-current="page">
            {title(page)}
          </b>
        </nav>
        <span
          className={cx(
            tone,
            "mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--tone-soft)] px-3 py-1.5 text-xs font-extrabold tracking-[0.1em] text-[var(--tone-ink)] uppercase",
          )}
        >
          <Icon className="size-3.5" aria-hidden />
          {group(page.group)}
        </span>
        <h1 className="mt-3 mb-0 text-[42px] leading-[1.1] font-extrabold tracking-[-0.03em] max-sm:text-[30px]">
          {lang === "en" || untranslated ? page.en.title : (translation?.title ?? page.title)}
        </h1>
        <div className="mt-3.5 flex flex-wrap items-center gap-x-3.5 gap-y-2 text-[13px] font-semibold text-subtle">
          {page.minutes && (
            <>
              <span>
                {page.minutes} {english ? "min read" : "мин унших"}
              </span>
              <i aria-hidden className="size-1 rounded-full bg-line-strong" />
            </>
          )}
          <span className="font-mono text-xs">{src}</span>
          <i aria-hidden className="size-1 rounded-full bg-line-strong" />
          <a href={edit} target="_blank" rel="noopener noreferrer" className="font-bold text-accent no-underline hover:underline">
            {english ? "Edit on GitHub" : "GitHub дээр засах"}
          </a>
        </div>
        {languages.length > 0 && (
          <nav aria-label="Language" className="mt-5 flex flex-wrap items-center gap-2">
            <span className="me-1 text-[13px] font-bold text-subtle">{english ? "This page:" : "Энэ хуудас:"}</span>
            {languages.map((entry) => {
              const on = (lang ?? "mn") === entry.lang;
              return (
                <Link
                  key={entry.lang}
                  href={entry.href}
                  aria-current={on ? "page" : undefined}
                  className={
                    on
                      ? "rounded-full border border-accent/30 bg-accent-soft px-3 py-1.5 text-[13px] font-bold text-accent no-underline"
                      : "rounded-full border border-line bg-card px-3 py-1.5 text-[13px] font-bold text-foreground-muted no-underline hover:border-accent/30 hover:text-accent"
                  }
                >
                  {LANGUAGE[entry.lang] ?? entry.lang}
                </Link>
              );
            })}
          </nav>
        )}
        {lede && <div className="doc doc-lede mt-[22px]" dangerouslySetInnerHTML={{ __html: lede }} />}
        {untranslated && (
          <p className="mt-5 mb-0 rounded-[14px] border border-line bg-background-subtle px-4 py-3 text-sm font-semibold text-foreground-muted">
            This page has not been translated yet — it is shown in Mongolian, the language it is written in.
          </p>
        )}
        {related.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="me-0.5 text-xs font-extrabold tracking-[0.06em] text-foreground-subtle uppercase">
              {english ? "Related" : "Холбоотой"}
            </span>
            {related.map((entry) => (
              <Link
                key={entry.slug}
                href={docHref(entry.slug, english)}
                className={cx(
                  groupOf(entry.group).tone,
                  "inline-flex items-center gap-[7px] rounded-full border border-line bg-card py-[5px] ps-2.5 pe-3 text-[13px] font-bold text-foreground-muted no-underline hover:border-accent/30 hover:bg-accent-soft/50 hover:text-accent",
                )}
              >
                <i aria-hidden className="size-[7px] rounded-[2px] bg-[var(--tone-fg)]" />
                {title(entry)}
              </Link>
            ))}
          </div>
        )}
        {page.facts.length > 0 && (
          <div className="mt-6 grid grid-cols-4 gap-2.5 max-md:grid-cols-2">
            {page.facts.map((fact, i) => {
              const FactIcon = FACT_ICONS[i % FACT_ICONS.length];
              return (
                <div
                  key={fact.label}
                  className={cx(
                    FACT_TONES[i % FACT_TONES.length],
                    "flex min-w-0 flex-col gap-2.5 rounded-2xl border border-[var(--tone-line)] bg-[linear-gradient(165deg,var(--tone-soft),var(--color-card)_72%)] px-4 py-3.5",
                  )}
                >
                  <span className="flex items-center justify-between">
                    <b className="text-[30px] leading-none font-extrabold tracking-[-0.03em]">{fact.n}</b>
                    <span className="grid size-[30px] place-items-center rounded-[9px] bg-[var(--tone-fg)] text-white">
                      <FactIcon className="size-[15px]" aria-hidden />
                    </span>
                  </span>
                  <span>
                    <span className="block text-[13.5px] font-extrabold text-foreground-muted">{english ? fact.labelEn : fact.label}</span>
                    <span className="mt-0.5 block truncate font-mono text-[11px] font-semibold text-[var(--tone-ink)]">{fact.note}</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
        <div className={cx("doc mt-6", tone)} lang={untranslated ? "mn" : undefined} dangerouslySetInnerHTML={{ __html: html }} />
        {html.includes('<pre class="mermaid">') && <Mermaid />}
        <DocEnhance english={english} />
        {isIndex && <DocsIndex pages={pages} english={english} />}
        <DocFeedback
          english={english}
          title={title(page)}
          path={`/docs/${slug}${lang ? `/${lang}` : ""}`}
          issues={`${GITHUB_REPO}/issues/new`}
          edit={edit}
        />
        <div className="mt-3.5 grid grid-cols-2 gap-3 max-sm:grid-cols-1" dir="ltr">
          {prev ? (
            <Link
              href={docHref(prev.slug, english)}
              className={cx(
                groupOf(prev.group).tone,
                "group flex items-center gap-3.5 rounded-[18px] border border-line px-[18px] py-4 text-foreground no-underline transition hover:border-[var(--tone-line)] hover:bg-[linear-gradient(165deg,var(--tone-soft),var(--color-card)_70%)]",
              )}
            >
              <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] transition group-hover:bg-[var(--tone-fg)] group-hover:text-white">
                <ArrowLeft className="size-[15px]" aria-hidden />
              </span>
              <span className="min-w-0">
                <small className="block text-xs font-bold text-[var(--tone-ink)]">
                  {english ? "Previous" : "Өмнөх"} · {group(prev.group)}
                </small>
                <b className="mt-[3px] block text-[17px] font-extrabold">{title(prev)}</b>
                <em className="mt-[3px] block truncate text-[12.5px] font-semibold text-foreground-subtle not-italic">
                  {sub(prev)}
                  {prev.minutes ? ` · ${prev.minutes} ${min}` : ""}
                </em>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              href={docHref(next.slug, english)}
              className={cx(
                groupOf(next.group).tone,
                "group flex items-center justify-end gap-3.5 rounded-[18px] border border-line px-[18px] py-4 text-end text-foreground no-underline transition hover:border-[var(--tone-line)] hover:bg-[linear-gradient(165deg,var(--tone-soft),var(--color-card)_70%)]",
              )}
            >
              <span className="min-w-0">
                <small className="block text-xs font-bold text-[var(--tone-ink)]">
                  {english ? "Next" : "Дараах"} · {group(next.group)}
                </small>
                <b className="mt-[3px] block text-[17px] font-extrabold">{title(next)}</b>
                <em className="mt-[3px] block truncate text-[12.5px] font-semibold text-foreground-subtle not-italic">
                  {sub(next)}
                  {next.minutes ? ` · ${next.minutes} ${min}` : ""}
                </em>
              </span>
              <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] transition group-hover:bg-[var(--tone-fg)] group-hover:text-white">
                <ArrowRight className="size-[15px]" aria-hidden />
              </span>
            </Link>
          )}
        </div>
      </article>
      <DocToc
        tone={tone}
        english={english}
        headings={
          isIndex
            ? [...new Set(pages.map((entry) => entry.group))].map((name) => ({
                id: `g-${pages.find((entry) => entry.group === name)!.slug}`,
                text: group(name),
                depth: 2 as const,
                tone: groupOf(name).tone,
              }))
            : headings.map((heading) => ({ ...heading, tone }))
        }
        info={{ minutes: page.minutes, src, edit }}
      />
    </div>
  );
}
