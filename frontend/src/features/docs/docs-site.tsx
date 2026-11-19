"use client";

/**
 * The docs site's own frame (docs.*), shared by the hub (/docs) and its three
 * section pages (/docs/start, /docs/library, /docs/updates, each with an /en):
 * a bar with the sections as real pages, the search and the language, and the
 * footer. A document (/docs/<slug>) draws the reading frame instead
 * (docs-shell.tsx).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import DocsLanguageToggle from "@/features/docs/docs-language-toggle";
import { useBrand } from "@/shared/brand-context";
import type { DocPage, DocRelease } from "@/features/docs/docs";
import { docHref, groupOf } from "@/features/docs/tones";
import { COPY, day } from "@/features/docs/docs-site-copy";

export type DocsNavGroup = { group: string; pages: DocPage[] };
export type DocsSection = "home" | "start" | "library" | "updates" | "presentations";

/** Where a section page is in a language; the hub is /docs and /docs/en, the presentations /docs/presentations(/en). */
export const sectionHref = (section: DocsSection, english: boolean) =>
  section === "home" ? (english ? "/docs/en" : "/docs") : `/docs/${section}${english ? "/en" : ""}`;

/** What every page of the site reads its words and documents through. */
export function useDocsSite(nav: DocsNavGroup[], english: boolean) {
  const pages = useMemo(() => nav.flatMap((entry) => entry.pages), [nav]);
  return {
    c: english ? COPY.en : COPY.mn,
    pages,
    title: (page: DocPage) => (english ? page.en.title : page.title),
    about: (page: DocPage) => (english ? page.en.summary || page.description : page.description),
    group: (name: string) => (english ? groupOf(name).en : name),
    href: (slug: string) => docHref(slug, english),
    bySlug: (slug: string) => pages.find((page) => page.slug === slug),
    languages: 1 + Math.max(0, ...pages.map((page) => page.translations.length)),
  };
}

/** A section's centred heading: a coloured eyebrow, the title (its <span> takes the accent), a line under it. */
export function Heading({
  tone,
  eyebrow,
  children,
  sub,
  level = 2,
}: {
  tone: string;
  eyebrow: string;
  children: React.ReactNode;
  sub?: string;
  level?: 1 | 2;
}) {
  const H = level === 1 ? "h1" : "h2";
  return (
    <div className="text-center">
      <span
        className={cn(
          tone,
          "inline-block rounded-full bg-[var(--tone-soft)] px-3.5 py-1.5 text-xs font-extrabold tracking-[0.12em] text-[var(--tone-ink)] uppercase",
        )}
      >
        {eyebrow}
      </span>
      <H className="mt-3.5 mb-0 text-[44px] leading-[1.1] font-extrabold tracking-[-0.035em] max-lg:text-[34px] [&_span]:text-accent">
        {children}
      </H>
      {sub && <p className="mx-auto mt-3 mb-0 max-w-[620px] text-[17px] leading-relaxed text-foreground-muted">{sub}</p>}
    </div>
  );
}

/** The title search: the first six documents whose title or summary hold the words; Enter opens the first. */
export function DocsSearch({ nav, english, big = false }: { nav: DocsNavGroup[]; english: boolean; big?: boolean }) {
  const { c, pages, title, about, group, href } = useDocsSite(nav, english);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLocaleLowerCase();
  const results = needle
    ? pages
        .filter((page) => `${title(page)} ${about(page)} ${page.en.title} ${page.en.summary}`.toLocaleLowerCase().includes(needle))
        .slice(0, 6)
    : [];

  // «/» focuses the bar's search, as its key hint says.
  useEffect(() => {
    if (big) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [big]);

  const go = () => results[0] && router.push(href(results[0].slug));
  return (
    <div className="relative">
      <label
        className={cn(
          "flex items-center gap-2.5 border border-line bg-card text-subtle",
          big
            ? "h-[58px] max-w-[520px] rounded-2xl ps-[18px] pe-2 shadow-[0_14px_30px_color-mix(in_oklab,var(--color-accent)_10%,transparent)]"
            : "h-[42px] w-[220px] rounded-xl px-3 text-sm",
        )}
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={c.searchLabel}
          placeholder={big ? c.searchHint : c.search}
          onKeyDown={(event) => {
            if (event.key === "Enter") go();
            if (event.key === "Escape") setQuery("");
          }}
          className={cn("min-w-0 flex-1 bg-transparent text-foreground outline-none", big && "text-base")}
        />
        {big ? (
          <button
            type="button"
            onClick={go}
            className="h-[42px] rounded-xl bg-accent px-5 text-[15px] font-bold text-on-accent shadow-[0_8px_18px_color-mix(in_oklab,var(--color-accent)_30%,transparent)] hover:bg-accent-hover"
          >
            {c.search}
          </button>
        ) : (
          <kbd className="rounded-md border border-line px-1.5 font-mono text-[11px]">/</kbd>
        )}
      </label>
      {results.length > 0 && (
        <div
          className={cn(
            "absolute top-full z-dropdown mt-1 rounded-[14px] border border-line bg-popover p-1 shadow-lg",
            big ? "inset-x-0 max-w-[520px]" : "end-0 w-[360px]",
          )}
        >
          {results.map((page) => (
            <Link
              key={page.slug}
              href={href(page.slug)}
              className="flex flex-col rounded-[10px] px-3 py-2 no-underline hover:bg-background-muted"
            >
              <b className="text-sm font-semibold text-foreground">
                {title(page)} <small className="font-medium text-subtle">· {group(page.group)}</small>
              </b>
              <span className="truncate text-xs text-subtle">{about(page)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** The bar, the page, the footer. `current` marks the section the reader is in. */
export default function DocsSite({
  nav,
  releases,
  english,
  current,
  children,
}: {
  nav: DocsNavGroup[];
  releases: DocRelease[];
  english: boolean;
  current: DocsSection;
  children: React.ReactNode;
}) {
  const { c, title, href, bySlug } = useDocsSite(nav, english);
  const brand = useBrand();
  const latest = releases[0];
  const sections: [DocsSection, string, string][] = [
    ["home", c.home, sectionHref("home", english)],
    ["start", c.start, sectionHref("start", english)],
    ["library", c.library, sectionHref("library", english)],
    ["updates", c.updates, sectionHref("updates", english)],
    ["presentations", c.slides, sectionHref("presentations", english)],
  ];
  const other = current === "home" ? ["/docs", "/docs/en"] : [sectionHref(current, false), sectionHref(current, true)];

  return (
    <div className="min-h-dvh overflow-hidden bg-card text-foreground">
      <div className="sticky top-0 z-sticky mx-auto max-w-[1240px] px-8 pt-4 max-sm:px-4">
        <header className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 rounded-[20px] border border-line bg-card/90 py-2.5 ps-4 pe-2.5 shadow-[0_10px_30px_color-mix(in_oklab,var(--color-foreground)_6%,transparent)] backdrop-blur lg:flex-nowrap lg:py-0">
          <Link
            href={sectionHref("home", english)}
            className="flex items-center gap-2.5 text-lg font-extrabold whitespace-nowrap text-foreground no-underline"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={brand.logoUrl} alt="" width={34} height={34} className="size-[34px] rounded-full" />
            {brand.name}
            <span className="tone-violet rounded-full border border-[var(--tone-line)] bg-[var(--tone-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--tone-ink)] max-sm:hidden">
              {c.docs}
            </span>
          </Link>
          <nav aria-label={c.sections} className="mx-auto flex gap-0.5 rounded-xl bg-background-muted p-1 max-lg:hidden">
            {sections.map(([key, label, to]) => (
              <Link
                key={key}
                href={to}
                aria-current={key === current ? "page" : undefined}
                className={cn(
                  "rounded-[9px] px-3.5 py-2 text-sm font-semibold no-underline",
                  key === current ? "bg-card text-foreground shadow-sm" : "text-foreground-muted hover:bg-card hover:text-foreground",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2 lg:ms-0">
            <div className="max-sm:hidden">
              <DocsSearch nav={nav} english={english} />
            </div>
            <DocsLanguageToggle english={english} mn={other[0]} en={other[1]} />
          </div>
          {/* Below lg the sections scroll in a row inside the bar, under the brand — as nexus.gerege.net's home does. */}
          <nav
            // The current section in view: on a phone it may sit past the row's edge.
            ref={(el) => el?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" })}
            aria-label={c.sections}
            className="order-last flex w-full gap-0.5 overflow-x-auto rounded-xl bg-background-muted p-1 [scrollbar-width:none] lg:hidden"
          >
            {sections.map(([key, label, to]) => (
              <Link
                key={key}
                href={to}
                aria-current={key === current ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-[9px] px-3.5 py-2 text-sm font-semibold no-underline",
                  key === current ? "bg-card text-foreground shadow-sm" : "text-foreground-muted hover:bg-card hover:text-foreground",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        </header>
      </div>

      <main>{children}</main>

      <footer className="border-t border-line bg-background-subtle">
        <div className="mx-auto max-w-[1240px] px-8 pt-12 pb-5 max-sm:px-4">
          <div className="grid grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-8 border-b border-line pb-9 max-lg:grid-cols-2">
            <div>
              <Link
                href={sectionHref("home", english)}
                className="flex items-center gap-2.5 text-lg font-extrabold text-foreground no-underline"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={brand.logoUrl} alt="" width={34} height={34} className="size-[34px] rounded-full" />
                {brand.name}
              </Link>
              <p className="mt-3.5 mb-4 max-w-[360px] text-sm leading-relaxed text-foreground-muted">{c.about}</p>
              {latest && (
                <span className="tone-teal inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-[13px] font-bold text-foreground-muted shadow-sm">
                  <span className="size-2 rounded-full bg-[var(--tone-fg)] shadow-[0_0_0_3px_var(--tone-line)]" />v{latest.version} ·{" "}
                  {c.updatedOn(day(latest.date))}
                </span>
              )}
            </div>
            {[
              [c.footer[0], ["index", "architecture", "modules", "operations"]],
              [c.footer[1], ["identity", "shell-contract", "runbooks", "translation"]],
              [c.footer[2], ["changelog", "security", "development"]],
            ].map(([heading, slugs]) => (
              <nav key={heading as string} aria-label={heading as string} className="flex flex-col gap-2.5">
                <b className="mb-1 text-sm">{heading}</b>
                {(slugs as string[])
                  .map(bySlug)
                  .filter((page): page is DocPage => !!page)
                  .map((page) => (
                    <Link
                      key={page.slug}
                      href={href(page.slug)}
                      className="text-sm font-semibold text-foreground-muted no-underline hover:text-foreground"
                    >
                      {title(page)}
                    </Link>
                  ))}
              </nav>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-[18px] text-[13px] font-semibold text-subtle">
            <span>© 2026 Gerege Systems LLC</span>
            <span className="flex gap-1">
              {(["mn", "en"] as const).map((lang) => (
                <Link
                  key={lang}
                  href={lang === "en" ? other[1] : other[0]}
                  hrefLang={lang}
                  className="rounded-md px-2 py-1 text-xs font-bold text-foreground-muted uppercase no-underline hover:bg-background-muted hover:text-foreground"
                >
                  {lang}
                </Link>
              ))}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** At a section page's foot: the next section, so the site reads front to back. */
export function NextSection({ to, label, english }: { to: DocsSection; label: string; english: boolean }) {
  const c = english ? COPY.en : COPY.mn;
  return (
    <div className="mx-auto max-w-[1240px] px-8 pb-16 max-sm:px-4">
      <Link
        href={sectionHref(to, english)}
        className="ms-auto flex max-w-[360px] flex-col items-end gap-1 rounded-2xl border border-line bg-card px-5 py-4 text-end no-underline hover:border-accent"
      >
        <small className="text-xs font-bold text-subtle uppercase">{c.next}</small>
        <b className="text-lg font-extrabold text-foreground">{label} →</b>
      </Link>
    </div>
  );
}
