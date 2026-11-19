"use client";

/**
 * The docs site's front door (docs.*, /docs and /docs/en), after the hubs of the
 * big developer docs: who it is for and a search up top, a map of how the
 * documents are made, then one card per section — where to start, the
 * library, what changed, the slides — each its own page (docs-start,
 * docs-library, docs-updates, /docs/presentations). Every figure is the
 * repository's: the pages are docs/mkdocs/pages.mjs, the releases CHANGELOG.md.
 */

import { Fragment } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, FileCode2, Library, Map as MapIcon, Presentation, Sparkles, Waypoints } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import type { DocRelease } from "@/features/docs/docs";
import DocsSite, { DocsSearch, Heading, sectionHref, useDocsSite, type DocsNavGroup } from "@/features/docs/docs-site";
import { MAP_GROUPS, PATHS, SOURCES, chip, day, shadow, tile } from "@/features/docs/docs-site-copy";
import { groupOf } from "@/features/docs/tones";

export default function DocsLanding({
  nav,
  releases,
  english = false,
}: {
  nav: DocsNavGroup[];
  releases: DocRelease[];
  english?: boolean;
}) {
  const { c, pages, group, href, languages } = useDocsSite(nav, english);
  const latest = releases[0];
  const cards = [
    { tone: "tone-blue", Icon: MapIcon, title: c.start, text: c.startCard, meta: `${PATHS.length} × 3`, to: sectionHref("start", english) },
    {
      tone: "tone-violet",
      Icon: Library,
      title: c.library,
      text: c.libraryCard(pages.length, nav.length),
      meta: `${pages.length} ${c.docsUnit}`,
      to: sectionHref("library", english),
    },
    {
      tone: "tone-teal",
      Icon: Sparkles,
      title: c.updates,
      text: c.updatesCard,
      meta: latest ? `v${latest.version} · ${day(latest.date)}` : "",
      to: sectionHref("updates", english),
    },
    {
      tone: "tone-amber",
      Icon: Presentation,
      title: c.slides,
      text: c.slidesCard,
      meta: "MN · EN · PPTX",
      to: english ? "/docs/presentations/en" : "/docs/presentations",
    },
  ];

  return (
    <DocsSite nav={nav} releases={releases} english={english} current="home">
      <section className="relative pt-12 pb-[72px] max-sm:pt-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-48 -right-24 h-[600px] w-[700px] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--tone-fg)_22%,transparent),transparent)] tone-amber"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute top-52 -left-48 h-[500px] w-[600px] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-accent)_18%,transparent),transparent)]"
        />
        <div className="relative mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-start gap-12 px-8 max-lg:grid-cols-1 max-sm:px-4">
          <div>
            <span className="inline-flex items-center gap-2.5 rounded-full border border-line bg-card py-1.5 ps-1.5 pe-4 text-sm font-bold shadow-sm">
              <span className={cn("tone-violet size-7 rounded-full", tile)}>
                <BookOpen className="size-4" aria-hidden />
              </span>
              {c.pill}
            </span>
            <h1 className="mt-5 mb-0 text-[50px] leading-[1.08] font-extrabold tracking-[-0.04em] max-lg:text-[44px] max-sm:text-[36px]">
              <span className="block">{c.h1a}</span>
              <span className="block text-accent">{c.h1b}</span>
            </h1>
            <p className="mt-5 mb-0 max-w-[540px] text-[17px] leading-relaxed text-foreground-muted">{c.lede}</p>
            <div className="mt-7">
              <DocsSearch nav={nav} english={english} big />
            </div>
            <div className="mt-[22px] flex flex-wrap gap-2.5">
              {[
                [String(pages.length), c.docsUnit],
                [String(languages), c.langUnit],
                ...(latest ? [[`v${latest.version}`, c.withCode]] : []),
              ].map(([value, label]) => (
                <div key={label} className="flex items-baseline gap-1.5 rounded-xl border border-line bg-card px-3 py-2 shadow-sm">
                  <b className="text-base font-extrabold tabular-nums">{value}</b>
                  <span className="text-[13px] font-semibold text-subtle">{label}</span>
                </div>
              ))}
            </div>
            <Link
              href={sectionHref("start", english)}
              className="mt-3.5 inline-block text-sm font-bold text-foreground-muted no-underline hover:text-accent"
            >
              {c.orStart}
            </Link>
          </div>

          <div
            aria-label={c.mapLabel}
            className="mt-2 flex flex-col gap-3 rounded-[26px] border border-line bg-card p-[18px] shadow-[0_30px_60px_color-mix(in_oklab,var(--color-foreground)_8%,transparent)]"
          >
            <div className="tone-blue flex flex-col gap-3 rounded-2xl bg-background-subtle p-3.5">
              <div className="flex items-center gap-3">
                <span className={cn(tile, "size-[38px] rounded-[11px]")}>
                  <Waypoints className="size-[19px]" aria-hidden />
                </span>
                <span>
                  <b className="block text-sm">{c.onePath}</b>
                  <small className="block font-mono text-[11px] text-subtle">{c.oneList}</small>
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                {["*.md", "generate-docs", "Next"].map((step) => (
                  <Fragment key={step}>
                    <span className={chip}>{step}</span>
                    <em className="font-bold text-foreground-subtle not-italic">→</em>
                  </Fragment>
                ))}
                <span className={cn(chip, "tone-amber")}>
                  {languages} {c.langUnit}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5 max-sm:grid-cols-1">
              {MAP_GROUPS.map((name) => nav.find((entry) => entry.group === name))
                .filter((entry) => !!entry)
                .map((entry) => {
                  const { tone, Icon } = groupOf(entry.group);
                  return (
                    <div
                      key={group(entry.group)}
                      className={cn(
                        tone,
                        "flex min-h-[118px] flex-col gap-2 rounded-2xl border border-[var(--tone-line)] bg-[linear-gradient(170deg,var(--tone-soft),var(--color-card)_75%)] p-3.5",
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className={cn(tile, "size-[34px] rounded-[10px]")}>
                          <Icon className="size-[17px]" aria-hidden />
                        </span>
                        <b className="text-[15px]">{group(entry.group)}</b>
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        {entry.pages.map((page) => (
                          <Link
                            key={page.slug}
                            href={href(page.slug)}
                            className={cn(chip, "px-2 py-0.5 text-[10.5px] no-underline hover:border-[var(--tone-fg)]")}
                          >
                            {page.slug}
                          </Link>
                        ))}
                      </span>
                    </div>
                  );
                })}
            </div>
            <div className="tone-blue flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-2xl border border-[var(--tone-line)] bg-[linear-gradient(90deg,var(--tone-soft),var(--color-background-subtle))] p-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-[var(--tone-line)] bg-card text-[var(--tone-fg)]">
                <FileCode2 className="size-[18px]" aria-hidden />
              </span>
              <span>
                <b className="block text-sm">{c.source}</b>
                <small className="block font-mono text-[11px] text-subtle">{c.sourceHint}</small>
              </span>
              <span className="flex w-full flex-wrap gap-1.5">
                {SOURCES.map((source) => (
                  <span key={source} className={cn(chip, "px-2 py-0.5 text-[10.5px]")}>
                    {source}
                  </span>
                ))}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="dc-explore"
        className="bg-[linear-gradient(180deg,var(--color-card),var(--color-background-subtle))] py-[72px]"
      >
        <div className="mx-auto max-w-[1240px] px-8 max-sm:px-4">
          <div id="dc-explore">
            <Heading tone="tone-blue" eyebrow={c.explore} sub={c.exploreSub}>
              {c.exploreA}
              <span>{c.exploreB}</span>
            </Heading>
          </div>
          <ul className="m-0 mt-10 grid list-none grid-cols-4 gap-5 p-0 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {cards.map((card) => (
              <li key={card.to}>
                <Link
                  href={card.to}
                  className={cn(
                    card.tone,
                    shadow,
                    "group flex h-full flex-col gap-3 rounded-3xl border border-line bg-[linear-gradient(170deg,var(--tone-soft),var(--color-card)_70%)] p-6 text-foreground no-underline transition hover:-translate-y-[3px] hover:border-[var(--tone-line)]",
                  )}
                >
                  <span className={cn(tile, "size-11")}>
                    <card.Icon className="size-[21px]" aria-hidden />
                  </span>
                  <h3 className="m-0 text-[22px] font-extrabold tracking-[-0.015em]">{card.title}</h3>
                  <p className="m-0 flex-1 text-[15px] leading-relaxed text-foreground-muted">{card.text}</p>
                  <span className="flex items-center justify-between gap-2 text-[13px] font-bold">
                    <span className="text-subtle">{card.meta}</span>
                    <span className="inline-flex items-center gap-1 text-[var(--tone-ink)]">
                      {c.open.replace(" →", "")}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {releases.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-line bg-card px-5 py-3.5 text-sm">
              <b className="font-extrabold">{c.latest}</b>
              {releases.slice(0, 3).map((release) => (
                <Link
                  key={release.version}
                  href={sectionHref("updates", english)}
                  className="min-w-0 truncate text-foreground-muted no-underline hover:text-foreground"
                >
                  <span className="font-mono font-bold text-foreground">v{release.version}</span> · {release.title}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </DocsSite>
  );
}
