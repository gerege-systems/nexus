"use client";

/** /docs/library (and /en): every document, by group, with what each is about and how long it reads. */
import Link from "next/link";
import { cn } from "@gerege-systems/ui";

import type { DocRelease } from "@/features/docs/docs";
import DocsSite, { Heading, NextSection, useDocsSite, type DocsNavGroup } from "@/features/docs/docs-site";
import { LANGUAGE, tile } from "@/features/docs/docs-site-copy";
import { groupOf } from "@/features/docs/tones";

export default function DocsLibrary({
  nav,
  releases,
  english = false,
}: {
  nav: DocsNavGroup[];
  releases: DocRelease[];
  english?: boolean;
}) {
  const { c, pages, title, about, group, href, languages } = useDocsSite(nav, english);
  const latest = releases[0];
  return (
    <DocsSite nav={nav} releases={releases} english={english} current="library">
      <section className="pt-12 pb-[72px]">
        <div className="mx-auto max-w-[1240px] px-8 max-sm:px-4">
          <Heading level={1} tone="tone-violet" eyebrow={c.all} sub={c.libSub}>
            {pages.length} {c.docsUnit} —{" "}
            <span>
              {nav.length} {c.groupsUnit}
            </span>
          </Heading>
          <div className="mt-10 grid grid-cols-3 items-stretch gap-5 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {nav.map((entry) => {
              const { tone, Icon } = groupOf(entry.group);
              const multi = entry.pages.find((page) => page.translations.length > 1);
              const bilingual = !multi && entry.pages.some((page) => page.translations.length === 1);
              return (
                <div
                  key={group(entry.group)}
                  className={cn(tone, "flex flex-col overflow-hidden rounded-[22px] border border-line bg-card")}
                >
                  <div className="flex items-center gap-3 border-b border-line bg-[linear-gradient(170deg,var(--tone-soft),var(--color-card)_85%)] px-5 py-[18px]">
                    <span className={cn(tile, "size-10")}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <h3 className="m-0 text-lg font-extrabold">{group(entry.group)}</h3>
                    <span className="ms-auto rounded-full border border-[var(--tone-line)] bg-card px-2.5 py-1 text-xs font-bold whitespace-nowrap text-[var(--tone-ink)]">
                      {entry.pages.length} {c.docsUnit}
                      {multi ? ` · ${languages} ${c.langUnit}` : bilingual ? " · MN/EN" : ""}
                    </span>
                  </div>
                  <ul className="m-0 list-none px-5 pt-1.5 pb-1">
                    {entry.pages.map((page) => (
                      <li key={page.slug} className="border-line-subtle [&+&]:border-t">
                        <Link
                          href={href(page.slug)}
                          className="group relative -mx-3 block rounded-xl py-3 ps-3 pe-11 text-foreground no-underline hover:bg-[var(--tone-soft)]"
                        >
                          <b className="text-[15px] font-bold">{title(page)}</b>
                          <span className="absolute end-3 top-[13px] text-xs font-semibold text-foreground-subtle transition-opacity group-hover:opacity-0">
                            {page.minutes ? `${page.minutes} ${c.min}` : latest ? `v${latest.version}` : ""}
                          </span>
                          <span
                            aria-hidden
                            className="absolute end-3.5 top-3 -translate-x-1 font-extrabold text-[var(--tone-fg)] opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100 rtl:translate-x-1"
                          >
                            →
                          </span>
                          <p className="mt-1 mb-0 truncate text-[13.5px] text-foreground-muted">{about(page)}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {multi && (
                    <div className="grid grid-cols-4 gap-1.5 px-5 pt-1.5 pb-2">
                      <span className="col-span-full my-0.5 text-xs font-bold text-foreground-subtle">{c.readIn(title(multi))}</span>
                      {[
                        { lang: "mn", href: `/docs/${multi.slug}` },
                        ...multi.translations.map((tr) => ({ lang: tr.lang, href: `/docs/${multi.slug}/${tr.lang}` })),
                      ].map((tr) => (
                        <Link
                          key={tr.lang}
                          href={tr.href}
                          className="rounded-full border border-[var(--tone-line)] bg-[var(--tone-soft)] py-1.5 text-center text-xs font-bold text-[var(--tone-ink)] no-underline hover:border-[var(--tone-fg)]"
                        >
                          {LANGUAGE[tr.lang] ?? tr.lang}
                        </Link>
                      ))}
                    </div>
                  )}
                  <Link
                    href={href(entry.pages[0].slug)}
                    className="mx-5 mt-auto border-t border-line-subtle pt-3.5 pb-[18px] text-[13px] font-extrabold text-[var(--tone-ink)] no-underline hover:underline"
                  >
                    {multi ? c.readTitle(title(multi)) : c.fromStart}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <NextSection to="updates" label={c.updates} english={english} />
    </DocsSite>
  );
}
