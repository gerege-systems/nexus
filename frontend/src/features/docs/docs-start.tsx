"use client";

/** /docs/start (and /en): where to start — three reading paths, each three documents in order. */
import Link from "next/link";
import { cn } from "@gerege-systems/ui";

import type { DocPage, DocRelease } from "@/features/docs/docs";
import DocsSite, { Heading, NextSection, useDocsSite, type DocsNavGroup } from "@/features/docs/docs-site";
import { PATHS, shadow, tile } from "@/features/docs/docs-site-copy";

export default function DocsStart({ nav, releases, english = false }: { nav: DocsNavGroup[]; releases: DocRelease[]; english?: boolean }) {
  const { c, title, href, bySlug } = useDocsSite(nav, english);
  return (
    <DocsSite nav={nav} releases={releases} english={english} current="start">
      <section className="pt-12 bg-[linear-gradient(180deg,var(--color-card),var(--color-background-subtle))] py-[72px]">
        <div className="mx-auto max-w-[1240px] px-8 max-sm:px-4">
          <Heading level={1} tone="tone-blue" eyebrow={c.whereEyebrow} sub={c.whereSub}>
            {c.whereA}
            <span>{c.whereB}</span>
          </Heading>
          <div className="mt-10 grid grid-cols-3 gap-5 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {PATHS.map((path) => {
              const text = english ? path.en : path.mn;
              const steps = path.slugs
                .map((slug, index) => ({ page: bySlug(slug), hint: text.hints[index] }))
                .filter((step): step is { page: DocPage; hint: string } => !!step.page);
              const total = steps.reduce((sum, step) => sum + (step.page.minutes ?? 0), 0);
              return (
                <div
                  key={path.slugs[0]}
                  className={cn(
                    path.tone,
                    shadow,
                    "flex flex-col overflow-hidden rounded-3xl border border-line bg-card transition hover:-translate-y-[3px] hover:border-[var(--tone-line)]",
                  )}
                >
                  <div className="flex flex-col gap-2.5 bg-[linear-gradient(170deg,var(--tone-soft),var(--color-card)_85%)] px-6 pt-6 pb-[18px]">
                    <span className="mb-1 flex items-center justify-between">
                      <span className={cn(tile, "size-11")}>
                        <path.Icon className="size-[21px]" aria-hidden />
                      </span>
                      <span className="rounded-full border border-[var(--tone-line)] bg-card px-2.5 py-1 text-xs font-bold text-[var(--tone-ink)]">
                        {text.who}
                      </span>
                    </span>
                    <h3 className="m-0 text-[22px] font-extrabold tracking-[-0.015em]">{text.title}</h3>
                    <p className="m-0 min-h-12 text-[15px] leading-relaxed text-foreground-muted">{text.lede}</p>
                    <span className="flex items-center gap-2 text-[13px] font-bold text-subtle">
                      {steps.length} {c.docsUnit}
                      <i aria-hidden className="size-1 rounded-full bg-line-strong" />~{total} {c.min}
                    </span>
                  </div>
                  <ol className="m-0 list-none px-6 pt-2 pb-3">
                    {steps.map(({ page, hint }, index) => (
                      <li
                        key={page.slug}
                        className="relative [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:start-[13px] [&:not(:last-child)]:before:top-[42px] [&:not(:last-child)]:before:-bottom-1.5 [&:not(:last-child)]:before:w-0.5 [&:not(:last-child)]:before:rounded-sm [&:not(:last-child)]:before:bg-[var(--tone-line)]"
                      >
                        <Link href={href(page.slug)} className="group flex items-center gap-3.5 py-2.5 text-foreground no-underline">
                          <span
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-full border-2 border-[var(--tone-fg)] text-xs font-extrabold",
                              index === 0 ? "bg-[var(--tone-fg)] text-white" : "bg-card text-[var(--tone-fg)]",
                            )}
                          >
                            {index + 1}
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <b className="text-[15px] transition-colors group-hover:text-[var(--tone-ink)]">{title(page)}</b>
                            <small className="text-[13px] text-subtle">{hint}</small>
                          </span>
                          {page.minutes && (
                            <span className="rounded-full bg-background-muted px-2 py-0.5 text-xs font-bold whitespace-nowrap text-foreground-subtle tabular-nums">
                              {page.minutes} {c.min}
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ol>
                  {steps[0] && (
                    <Link
                      href={href(steps[0].page.slug)}
                      className="mx-5 mt-auto mb-5 flex h-[46px] items-center justify-center rounded-[14px] border border-[var(--tone-line)] bg-[var(--tone-soft)] text-[15px] font-extrabold text-[var(--tone-ink)] no-underline hover:bg-[var(--tone-fg)] hover:text-white"
                    >
                      {c.go}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <NextSection to="library" label={c.library} english={english} />
    </DocsSite>
  );
}
