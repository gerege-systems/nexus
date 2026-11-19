"use client";

/** /docs/updates (and /en): the latest releases from CHANGELOG.md and how the docs get published. */
import Link from "next/link";
import { CheckCircle2, GitPullRequest, Hammer, Rocket } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import type { DocRelease } from "@/features/docs/docs";
import DocsSite, { Heading, useDocsSite, type DocsNavGroup } from "@/features/docs/docs-site";
import { day, shadow, tile } from "@/features/docs/docs-site-copy";

export default function DocsUpdates({
  nav,
  releases,
  english = false,
}: {
  nav: DocsNavGroup[];
  releases: DocRelease[];
  english?: boolean;
}) {
  const { c, pages, href, languages } = useDocsSite(nav, english);
  const latest = releases[0];
  return (
    <DocsSite nav={nav} releases={releases} english={english} current="updates">
      <section className="pt-12 bg-[linear-gradient(180deg,var(--color-card),var(--color-background-subtle))] py-[72px]">
        <div className="mx-auto max-w-[1240px] px-8 max-sm:px-4">
          <Heading level={1} tone="tone-teal" eyebrow={c.updates}>
            {c.updA}
            <span>{c.updB}</span>
          </Heading>
          <div className="mt-10 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-5 max-lg:grid-cols-1">
            <section aria-labelledby="dc-changes" className={cn(shadow, "flex flex-col gap-4 rounded-3xl border border-line bg-card p-6")}>
              <div className="flex items-center justify-between gap-3">
                <h3 id="dc-changes" className="m-0 text-xl font-extrabold">
                  {c.latest}
                </h3>
                <Link
                  href={href("changelog")}
                  className="rounded-full border border-accent/25 bg-accent-soft px-3.5 py-1.5 text-[13px] font-extrabold text-accent no-underline"
                >
                  {c.allChanges}
                </Link>
              </div>
              <ol className="m-0 list-none p-0">
                {releases.map((release, index) => (
                  <li
                    key={release.version}
                    className="relative flex gap-4 pb-[18px] last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:start-1.5 [&:not(:last-child)]:before:top-[18px] [&:not(:last-child)]:before:bottom-0 [&:not(:last-child)]:before:w-0.5 [&:not(:last-child)]:before:bg-line"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-1 size-3.5 shrink-0 rounded-full border-[3px] bg-card",
                        index === 0 ? "border-accent" : "border-accent/35",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <b className="font-mono text-sm">v{release.version}</b>
                        {index === 0 && (
                          <em className="tone-teal rounded-full bg-[var(--tone-soft)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--tone-ink)] not-italic">
                            {c.fresh}
                          </em>
                        )}
                        <time dateTime={release.date} className="ms-auto text-xs font-bold text-foreground-subtle">
                          {day(release.date)}
                        </time>
                      </span>
                      <p className="mt-1 mb-0 text-[15px] leading-normal font-semibold text-foreground-muted">{release.title}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
            <section aria-labelledby="dc-how" className={cn(shadow, "flex flex-col gap-4 rounded-3xl border border-line bg-card p-6")}>
              <h3 id="dc-how" className="m-0 text-xl font-extrabold">
                {c.how}
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-foreground-muted">
                {c.howText}
                <code className="font-mono">main</code>
                {c.howText2}
              </p>
              <ol className="m-0 mt-1 grid list-none grid-cols-3 gap-3 p-0 max-sm:grid-cols-1">
                {[
                  { tone: "tone-teal", Icon: GitPullRequest, title: "Review", hint: c.review },
                  { tone: "tone-blue", Icon: Hammer, title: "Build", hint: "generate-docs → Next" },
                  { tone: "tone-amber", Icon: Rocket, title: "Deploy", hint: c.publishIn(languages) },
                ].map((step, index, all) => (
                  <li
                    key={step.title}
                    className={cn(
                      step.tone,
                      "relative flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--tone-line)] bg-[linear-gradient(170deg,var(--tone-soft),var(--color-card)_85%)] px-2.5 py-4 text-center",
                    )}
                  >
                    <span className={cn(tile, "size-10")}>
                      <step.Icon className="size-5" aria-hidden />
                    </span>
                    <b className="text-[15px]">{step.title}</b>
                    <small className="text-[12.5px] font-semibold text-subtle">{step.hint}</small>
                    {index < all.length - 1 && (
                      <span
                        aria-hidden
                        className="absolute top-1/2 -right-3 z-10 grid size-[22px] translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-card text-xs font-extrabold text-subtle max-sm:hidden rtl:right-auto rtl:-left-3 rtl:-translate-x-1/2 rtl:rotate-180"
                      >
                        →
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              <div className="mt-auto flex items-center gap-2 rounded-xl bg-background-subtle px-3.5 py-2.5 text-[13px] font-bold text-foreground-muted">
                <CheckCircle2 className="tone-teal size-4 text-[var(--tone-fg)]" aria-hidden />
                {c.published}
                {latest ? `${day(latest.date)} · v${latest.version} · ` : ""}
                {pages.length} {c.docsUnit}
              </div>
            </section>
          </div>
        </div>
      </section>
    </DocsSite>
  );
}
