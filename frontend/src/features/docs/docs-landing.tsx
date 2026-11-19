"use client";

/**
 * The docs app's front page (docs.*): the layout of the «Баримт бичгийн сайт —
 * нүүр» design in the console's tokens — a search and a map of how the
 * documents are made, three reading paths, every document by group, and what
 * changed lately. Every figure is the repository's: the pages are
 * docs/mkdocs/pages.mjs, the descriptions their first paragraphs, the releases
 * CHANGELOG.md (scripts/generate-docs.mjs).
 */

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  Code2,
  FileCode2,
  GitPullRequest,
  Hammer,
  Rocket,
  Search,
  ServerCog,
  Sparkles,
  Waypoints,
} from "lucide-react";
import { cn } from "@gerege-systems/ui";

import DocsLanguageToggle from "@/features/docs/docs-language-toggle";
import { useBrand } from "@/shared/brand-context";
import type { DocPage, DocRelease } from "@/features/docs/docs";
import { docHref, groupOf } from "@/features/docs/tones";

const LANGUAGE: Record<string, string> = { mn: "Монгол", en: "English" };
const PATHS = [
  {
    tone: "tone-blue",
    Icon: Sparkles,
    mn: {
      who: "Шинэ гишүүн, удирдлага",
      title: "Платформыг ойлгох",
      lede: "Юу вэ, яаж бүтсэн, хэн хэрхэн нэвтэрдэг вэ.",
      hints: ["Юу, хэнд зориулсан", "Урсгал, цөм, өгөгдлийн сан", "e-ID, session, үүрэг"],
    },
    en: {
      who: "New members, management",
      title: "Understand the platform",
      lede: "What it is, how it is built, who signs in and how.",
      hints: ["What it is and who it is for", "Planes, core, database", "e-ID, sessions, roles"],
    },
    slugs: ["index", "architecture", "identity"],
  },
  {
    tone: "tone-violet",
    Icon: Code2,
    mn: {
      who: "Хөгжүүлэгч",
      title: "App бичих",
      lede: "Бизнесийн логикоо бич. Нэвтрэлт, эрх, цэс, миграц, тайланг платформоос ав.",
      hints: ["pkg/nexus-ээр бүртгүүлэх", "Өөрийн брэнд, домэйн", "Native бүрхүүлтэй холбох"],
    },
    en: {
      who: "Developers",
      title: "Write an app",
      lede: "Write your business logic; take sign-in, permissions, menus, migrations and reports from the platform.",
      hints: ["Register through pkg/nexus", "Your own brand and domain", "Talk to the native shells"],
    },
    slugs: ["modules", "distribution", "shell-contract"],
  },
  {
    tone: "tone-amber",
    Icon: ServerCog,
    mn: {
      who: "Оператор, DevOps",
      title: "Ажиллуулах",
      lede: "Deploy, нөөцлөлт, дохио, аюулгүй байдал — суулгацыг тогтвортой барих.",
      hints: ["Deploy ба ажиллагааны дүрэм", "Дохио бүрд эхний 5 минут", "Эмзэг байдлыг мэдээлэх"],
    },
    en: {
      who: "Operators, DevOps",
      title: "Run it",
      lede: "Deploys, backups, alerts, security — keeping an installation steady.",
      hints: ["Deploys and the rules of operation", "The first five minutes of every alert", "Reporting a vulnerability"],
    },
    slugs: ["operations", "runbooks", "security"],
  },
];
const COPY = {
  mn: {
    docs: "Баримт бичиг",
    sections: "Хэсгүүд",
    start: "Эхлэх",
    all: "Бүх баримт",
    updates: "Шинэчлэл",
    search: "Хайх",
    searchLabel: "Баримтаас хайх",
    searchHint: "«app бүртгэх», «e-ID», «нөөцлөлт»…",
    pill: "Платформын баримт бичиг",
    h1a: "Кодоос уншиж бичсэн —",
    h1b: "одоогийн байдал.",
    lede: "Архитектур, танилт, app бичих, distribution, ажиллагаа, гарын авлага — репогийн өөрийн баримт. Нэвтрэх шаардлагагүй.",
    docsUnit: "баримт",
    langUnit: "хэл",
    withCode: "кодтой хамт шинэчлэгдэнэ",
    orStart: "эсвэл зорилгоор нь эхлэх ↓",
    mapLabel: "Баримтын бүтэц",
    onePath: "Баримт бүр нэг замаар",
    oneList: "pages.mjs · нэг жагсаалт",
    source: "Эх сурвалж — код",
    sourceHint: "зөрвөл код зөв — PR-ээр засна",
    whereEyebrow: "Хаанаас эхлэх вэ",
    whereSub: "Зорилгоо сонгоод дарааллаар нь уншаарай. Зам бүр 3 баримт.",
    whereA: "Нэг баримтын сан — ",
    whereB: "гурван зам",
    min: "мин",
    go: "Эхлэх →",
    libSub: "Баримт бүр кодын аль хэсгээс уншиж бичигдсэнээ заана.",
    groupsUnit: "бүлэг",
    readIn: (title: string) => `«${title}»-г уншиж болох хэл`,
    readTitle: (title: string) => `${title} унших →`,
    fromStart: "Эхнээс нь унших →",
    updA: "Код өөрчлөгдөхөд — ",
    updB: "баримт ч өөрчлөгдөнө",
    latest: "Сүүлийн өөрчлөлт",
    allChanges: "Бүх өөрчлөлт →",
    fresh: "Шинэ",
    how: "Яаж шинэчлэгддэг вэ",
    howText: "Баримтыг кодын PR-тэй хамт засна. ",
    howText2: "-д нэгтгэгдэхэд автоматаар нийтлэгдэнэ — гараар юу ч хийхгүй.",
    review: "Код ба баримт нэг PR-д",
    publishIn: (n: number) => `${n} хэлээр нийтлэгдэнэ`,
    published: "Сүүлд нийтэлсэн: ",
    about: "Хаалттай суурь платформын баримт бичиг. Кодоос уншиж бичсэн, кодтой хамт шинэчлэгдэнэ.",
    updatedOn: (d: string) => `${d}-нд шинэчилсэн`,
    footer: ["Эхлэх", "Лавлах", "Төсөл"],
  },
  en: {
    docs: "Documentation",
    sections: "Sections",
    start: "Start",
    all: "All documents",
    updates: "Updates",
    search: "Search",
    searchLabel: "Search the docs",
    searchHint: "“register an app”, “e-ID”, “backups”…",
    pill: "Platform documentation",
    h1a: "Read from the code —",
    h1b: "the way it is today.",
    lede: "Architecture, identity, writing apps, distribution, operations, runbooks — the repository's own documentation. No sign-in needed.",
    docsUnit: "documents",
    langUnit: "languages",
    withCode: "updated with the code",
    orStart: "or start from a goal ↓",
    mapLabel: "How the docs are made",
    onePath: "Every document, one path",
    oneList: "pages.mjs · one list",
    source: "The source is the code",
    sourceHint: "where they differ, the code is right — fix it by PR",
    whereEyebrow: "Where to start",
    whereSub: "Pick a goal and read in order. Each path is three documents.",
    whereA: "One library — ",
    whereB: "three paths",
    min: "min",
    go: "Start →",
    libSub: "Every document says which part of the code it was read from.",
    groupsUnit: "groups",
    readIn: (title: string) => `${title} is available in`,
    readTitle: (title: string) => `Read the ${title.toLowerCase()} →`,
    fromStart: "Read from the start →",
    updA: "When the code changes — ",
    updB: "so do the docs",
    latest: "Latest changes",
    allChanges: "All changes →",
    fresh: "New",
    how: "How they are updated",
    howText: "Docs are changed in the same PR as the code. Merged into ",
    howText2: ", they are published on their own — nothing by hand.",
    review: "Code and docs in one PR",
    publishIn: (n: number) => `Published in ${n} languages`,
    published: "Last published: ",
    about: "Documentation for a closed foundation platform. Read from the code, updated with it.",
    updatedOn: (d: string) => `updated ${d}`,
    footer: ["Start", "Reference", "Project"],
  },
};
const MAP_GROUPS = ["Платформ", "App", "Ажиллагаа"];
const SOURCES = ["backend/", "pkg/nexus", "internal/workspace", "frontend/src/shared/i18n"];
const day = (date: string) => date.slice(5).replace("-", ".");

const chip =
  "rounded-full border border-[var(--tone-line)] bg-card px-2.5 py-1 font-mono text-[11px] font-semibold whitespace-nowrap text-[var(--tone-ink)]";
const tile =
  "grid shrink-0 place-items-center rounded-xl bg-[var(--tone-fg)] text-white shadow-[0_6px_14px_color-mix(in_oklab,var(--tone-fg)_30%,transparent)]";
const shadow = "shadow-[0_18px_40px_color-mix(in_oklab,var(--color-foreground)_6%,transparent)]";

function Heading({ tone, eyebrow, children, sub }: { tone: string; eyebrow: string; children: React.ReactNode; sub?: string }) {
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
      <h2 className="mt-3.5 mb-0 text-[44px] leading-[1.1] font-extrabold tracking-[-0.035em] max-lg:text-[34px] [&_span]:text-accent">
        {children}
      </h2>
      {sub && <p className="mx-auto mt-3 mb-0 max-w-[620px] text-[17px] leading-relaxed text-foreground-muted">{sub}</p>}
    </div>
  );
}

export default function DocsLanding({
  nav,
  releases,
  english = false,
}: {
  nav: { group: string; pages: DocPage[] }[];
  releases: DocRelease[];
  english?: boolean;
}) {
  const c = english ? COPY.en : COPY.mn;
  const title = (page: DocPage) => (english ? page.en.title : page.title);
  const about = (page: DocPage) => (english ? page.en.summary || page.description : page.description);
  const group = (name: string) => (english ? groupOf(name).en : name);
  const href = (slug: string) => docHref(slug, english);
  const brand = useBrand();
  const router = useRouter();
  const pages = useMemo(() => nav.flatMap((entry) => entry.pages), [nav]);
  const bySlug = (slug: string) => pages.find((page) => page.slug === slug);
  const [query, setQuery] = useState("");
  const navSearch = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLocaleLowerCase();
  const results = needle
    ? pages
        .filter((page) => `${title(page)} ${about(page)} ${page.en.title} ${page.en.summary}`.toLocaleLowerCase().includes(needle))
        .slice(0, 6)
    : [];
  const languages = 1 + Math.max(0, ...pages.map((page) => page.translations.length));
  const latest = releases[0];

  // «/» focuses the search, as the design's key hint says.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      event.preventDefault();
      navSearch.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = () => results[0] && router.push(href(results[0].slug));
  const search = (big: boolean) => (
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
          ref={big ? undefined : navSearch}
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

  return (
    <div className="min-h-dvh overflow-hidden bg-card text-foreground">
      <div className="sticky top-0 z-sticky mx-auto max-w-[1240px] px-8 pt-4 max-sm:px-4">
        <header className="flex h-16 items-center gap-4 rounded-[20px] border border-line bg-card/90 ps-4 pe-2.5 shadow-[0_10px_30px_color-mix(in_oklab,var(--color-foreground)_6%,transparent)] backdrop-blur">
          <Link
            href={english ? "/docs/en" : "/docs"}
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
            {[
              ["#paths", c.start],
              ["#lib", c.all],
              ["#upd", c.updates],
              [english ? "/docs/slides/en" : "/docs/slides", english ? "Slides" : "Танилцуулга"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-[9px] px-3.5 py-2 text-sm font-semibold text-foreground-muted no-underline hover:bg-card hover:text-foreground"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2 lg:ms-0">
            <div className="max-sm:hidden">{search(false)}</div>
            <DocsLanguageToggle english={english} mn="/docs" en="/docs/en" />
          </div>
        </header>
      </div>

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
            <div className="mt-7">{search(true)}</div>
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
            <a href="#paths" className="mt-3.5 inline-block text-sm font-bold text-foreground-muted no-underline hover:text-accent">
              {c.orStart}
            </a>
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

      <section id="paths" className="scroll-mt-24 bg-[linear-gradient(180deg,var(--color-card),var(--color-background-subtle))] py-[72px]">
        <div className="mx-auto max-w-[1240px] px-8 max-sm:px-4">
          <Heading tone="tone-blue" eyebrow={c.whereEyebrow} sub={c.whereSub}>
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

      <section id="lib" className="scroll-mt-24 py-[72px]">
        <div className="mx-auto max-w-[1240px] px-8 max-sm:px-4">
          <Heading tone="tone-violet" eyebrow={c.all} sub={c.libSub}>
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

      <section id="upd" className="scroll-mt-24 bg-[linear-gradient(180deg,var(--color-card),var(--color-background-subtle))] py-[72px]">
        <div className="mx-auto max-w-[1240px] px-8 max-sm:px-4">
          <Heading tone="tone-teal" eyebrow={c.updates}>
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

      <footer className="border-t border-line bg-background-subtle">
        <div className="mx-auto max-w-[1240px] px-8 pt-12 pb-5 max-sm:px-4">
          <div className="grid grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-8 border-b border-line pb-9 max-lg:grid-cols-2">
            <div>
              <Link
                href={english ? "/docs/en" : "/docs"}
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
            {bySlug("index") && (
              <span className="flex gap-1">
                {[
                  { lang: "mn", href: "/docs/index" },
                  ...bySlug("index")!.translations.map((tr) => ({ lang: tr.lang, href: `/docs/index/${tr.lang}` })),
                ].map((tr) => (
                  <Link
                    key={tr.lang}
                    href={tr.href}
                    className="rounded-md px-2 py-1 text-xs font-bold text-foreground-muted uppercase no-underline hover:bg-background-muted hover:text-foreground"
                  >
                    {tr.lang}
                  </Link>
                ))}
              </span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
