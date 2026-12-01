"use client";

/**
 * The docs app's frame, from the «Баримт бичгийн сайт — баримтын хуудас»
 * design: a bar across the top (the brand, the search, the language and
 * «Засах» on GitHub, a line for how far the page has been read), the groups
 * and pages down the side with a filter, their counts and reading times. The
 * search opens over the page (⌘K or /) and looks through titles, what each
 * page is about and its section headings. /docs itself is the door and draws
 * its own page.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ListFilter, Menu as HamburgerIcon, PenLine, Presentation, Search } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import DocsLanguageToggle from "@/features/docs/docs-language-toggle";
import { docHref, docsLanguage, groupOf, pageIcon } from "@/features/docs/tones";
import { useBrand } from "@/shared/brand-context";

export interface DocsNavPage {
  slug: string;
  title: string;
  titleEn: string;
  sub: string;
  subEn: string;
  minutes: number | null;
  src: string;
  fresh: boolean;
  keywords: string;
}
export interface DocsNav {
  group: string;
  pages: DocsNavPage[];
}

const POPULAR = ["dbguard", "session", "migration", "bridge"];

export default function DocsShell({ nav, repo, children }: { nav: DocsNav[]; repo: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const brand = useBrand();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [filter, setFilter] = useState("");
  const [read, setRead] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLElement>(null);
  // The front page draws its own bar. On the docs host it is served at "/"
  // (proxy.ts rewrites it to /docs and keeps the address), so "/" is the door
  // too — read as a page, it was drawn inside this shell: two bars, two searches.
  // The presentations (/docs/presentations) and the site's section pages (/docs/start, /library, /updates) draw their own frame too.
  const door =
    pathname === "/" ||
    pathname === "/docs" ||
    pathname === "/docs/en" ||
    pathname.startsWith("/docs/presentations") ||
    /^\/docs\/(start|library|updates)(\/en)?$/.test(pathname);
  const { slug: current = "", english } = docsLanguage(pathname);
  const pages = useMemo(() => nav.flatMap((entry) => entry.pages.map((page) => ({ ...page, group: entry.group }))), [nav]);
  const name = (page: DocsNavPage) => (english ? page.titleEn : page.title);
  const groupName = (group: string) => (english ? groupOf(group).en : group);
  const min = english ? "min" : "мин";

  // ⌘K / Ctrl+K and «/» open the search; Esc closes it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // How far the page has been read: the line under the bar.
  useEffect(() => {
    const node = area.current;
    if (!node) return;
    const onScroll = () => {
      const room = node.scrollHeight - node.clientHeight;
      setRead(room > 0 ? Math.min(100, (node.scrollTop / room) * 100) : 0);
    };
    onScroll();
    node.addEventListener("scroll", onScroll, { passive: true });
    return () => node.removeEventListener("scroll", onScroll);
  }, [pathname, door]);

  if (door) return <>{children}</>;

  const here = pages.find((page) => page.slug === current);
  const needle = query.trim().toLocaleLowerCase();
  const results = needle
    ? pages.filter((page) =>
        `${page.title} ${page.titleEn} ${page.sub} ${page.subEn} ${page.keywords}`.toLocaleLowerCase().includes(needle),
      )
    : pages;
  const go = (slug: string) => {
    router.push(docHref(slug, english));
    setSearching(false);
    setQuery("");
  };
  const shown = filter.trim().toLocaleLowerCase();

  const sidebar = (onNavigate?: () => void) => (
    <nav aria-label={english ? "Documents" : "Баримтууд"} className="flex flex-col px-3 pt-3.5 pb-10">
      <Link
        href={english ? "/docs/presentations/en" : "/docs/presentations"}
        onClick={onNavigate}
        className="mb-2 flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-sm font-semibold text-foreground-muted no-underline hover:bg-background-muted hover:text-foreground sm:hidden"
      >
        <Presentation className="size-4 text-subtle" aria-hidden />
        {english ? "Presentations" : "Танилцуулга"}
      </Link>
      <label className="mb-2 flex h-[38px] items-center gap-2 rounded-[10px] border border-line bg-card px-2.5 text-[13px] font-semibold text-foreground-subtle">
        <ListFilter className="size-4 shrink-0" aria-hidden />
        <input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder={english ? "Filter the menu…" : "Цэс шүүх…"}
          aria-label={english ? "Filter the menu" : "Цэс шүүх"}
          className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-foreground-subtle"
        />
      </label>
      {nav.map((entry) => {
        const visible = entry.pages.filter((page) => !shown || `${page.title} ${page.titleEn}`.toLocaleLowerCase().includes(shown));
        if (visible.length === 0) return null;
        return (
          <div key={entry.group} className="mb-1">
            {/* A document's menu stays open: every group shows all its pages. */}
            <h3 className="px-2.5 pt-3 pb-1.5 text-[11px] font-bold tracking-[0.08em] text-subtle uppercase">{groupName(entry.group)}</h3>
            <div className="flex flex-col gap-0.5">
              {visible.map((page) => {
                const on = page.slug === current;
                const Icon = pageIcon(page.slug);
                return (
                  <Link
                    key={page.slug}
                    href={docHref(page.slug, english)}
                    onClick={onNavigate}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-sm leading-tight font-semibold no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      on ? "bg-accent-soft text-accent" : "text-foreground-muted hover:bg-background-muted hover:text-foreground",
                    )}
                  >
                    <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", on ? "text-accent" : "text-subtle")}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 py-2">{name(page)}</span>
                    {page.fresh && (
                      <small className="tone-teal rounded-full bg-[var(--tone-soft)] px-[7px] py-px text-[10.5px] font-extrabold text-[var(--tone-ink)]">
                        {english ? "new" : "шинэ"}
                      </small>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-card text-foreground">
      <header className="relative z-sticky flex h-16 shrink-0 items-center gap-4 border-b border-line bg-card/90 px-6 backdrop-blur max-lg:px-4">
        <IconButton
          ref={trigger}
          aria-label={english ? "Menu" : "Цэс"}
          aria-expanded={open}
          icon={<HamburgerIcon />}
          variant="ghost"
          size="sm"
          className="lg:hidden"
          onClick={() => setOpen(true)}
        />
        <Link
          href={english ? "/docs/en" : "/docs"}
          className="flex w-[236px] shrink-0 items-center gap-2.5 text-foreground no-underline max-lg:w-auto"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.logoUrl} width={32} height={32} alt="" className="size-8 shrink-0 rounded-full" />
          <span className="min-w-0 leading-tight">
            <b className="block truncate text-base font-extrabold">{brand.name}</b>
            <small className="block text-[11px] font-semibold text-subtle">{english ? "Documentation" : "Баримт бичиг"}</small>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSearching(true)}
          aria-haspopup="dialog"
          className="mx-auto hidden h-10 w-full max-w-[440px] items-center gap-2 rounded-xl border border-line bg-background-subtle px-3 text-sm text-subtle hover:border-accent/30 md:flex"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate text-start">
            {english ? "Search documents, paths, package names…" : "Баримт, зам, багцын нэр хайх…"}
          </span>
          <kbd className="rounded-md border border-line bg-card px-1.5 font-mono text-[11px]">⌘K</kbd>
        </button>
        <div className="ms-auto flex items-center gap-2 md:ms-0">
          <IconButton
            aria-label={english ? "Search" : "Хайх"}
            icon={<Search />}
            variant="ghost"
            size="sm"
            className="md:hidden"
            onClick={() => setSearching(true)}
          />
          <Link
            href={english ? "/docs/presentations/en" : "/docs/presentations"}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line px-3 text-[13px] font-bold text-foreground-muted no-underline hover:bg-background-muted hover:text-foreground max-sm:hidden"
          >
            <Presentation className="size-4" aria-hidden />
            {english ? "Presentations" : "Танилцуулга"}
          </Link>
          {current && <DocsLanguageToggle english={english} mn={docHref(current, false)} en={docHref(current, true)} />}
          {here && (
            <a
              href={`${repo}/edit/main/${here.src}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line px-3 text-[13px] font-bold text-foreground-muted no-underline hover:bg-background-muted hover:text-foreground max-sm:hidden"
            >
              <PenLine className="size-4" aria-hidden />
              {english ? "Edit" : "Засах"}
            </a>
          )}
        </div>
        <span
          aria-hidden
          className="absolute start-0 -bottom-px h-0.5 rounded-e-sm bg-[linear-gradient(90deg,var(--color-violet,#6d4ae0),var(--color-accent))] transition-[width] duration-150"
          style={{ width: `${read}%` }}
        />
      </header>
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label={english ? "Documents" : "Баримтууд"}
          className="hidden w-[260px] shrink-0 overflow-y-auto border-r border-line bg-card lg:block"
        >
          {sidebar()}
        </aside>
        <main ref={area} data-work-area className="relative min-h-0 min-w-0 flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          showClose={false}
          aria-describedby={undefined}
          returnFocusTo={trigger}
          className="w-[280px] overflow-y-auto bg-card p-0"
        >
          <SheetTitle className="sr-only">{english ? "Documents" : "Баримтууд"}</SheetTitle>
          {sidebar(() => setOpen(false))}
        </SheetContent>
      </Sheet>

      {searching && (
        <div
          className="fixed inset-0 z-modal flex items-start justify-center bg-foreground/30 px-4 pt-24 backdrop-blur-[3px]"
          onClick={() => setSearching(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={english ? "Search the docs" : "Баримт хайх"}
            onClick={(event) => event.stopPropagation()}
            className="w-[640px] max-w-full overflow-hidden rounded-[20px] border border-line bg-card shadow-[0_30px_80px_color-mix(in_oklab,var(--color-foreground)_25%,transparent)]"
          >
            <div className="flex h-[58px] items-center gap-2.5 border-b border-line px-4 text-subtle">
              <Search className="size-[18px] shrink-0" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCursor(0);
                }}
                placeholder={english ? "Search documents, paths, package names…" : "Баримт, зам, багцын нэр хайх…"}
                aria-label={english ? "Search the docs" : "Баримт хайх"}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setSearching(false);
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setCursor((at) => Math.min(at + 1, results.length - 1));
                  }
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setCursor((at) => Math.max(at - 1, 0));
                  }
                  if (event.key === "Enter" && results[cursor]) go(results[cursor].slug);
                }}
                className="min-w-0 flex-1 bg-transparent text-base font-semibold text-foreground outline-none"
              />
              <button
                type="button"
                onClick={() => setSearching(false)}
                className="rounded-md border border-line px-1.5 font-mono text-[11px]"
              >
                Esc
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3 pb-1">
              <span className="me-1 text-[11px] font-extrabold tracking-[0.06em] text-foreground-subtle uppercase">
                {english ? "Popular" : "Түгээмэл"}
              </span>
              {POPULAR.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQuery(term);
                    setCursor(0);
                  }}
                  className="rounded-[7px] bg-background-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground-muted hover:bg-accent-soft hover:text-accent"
                >
                  {term}
                </button>
              ))}
            </div>
            <div className="max-h-[420px] overflow-auto px-2 pt-1.5 pb-2.5">
              <p className="m-0 px-2.5 pt-2 pb-1.5 text-[11px] font-extrabold tracking-[0.06em] text-foreground-subtle uppercase">
                {needle ? `${english ? "Results" : "Илэрц"} · ${results.length}` : english ? "All documents" : "Бүх баримт"}
              </p>
              {results.length === 0 ? (
                <div className="px-2.5 py-7 text-center">
                  <b className="block text-[15px]">{english ? "Nothing found" : "Илэрц олдсонгүй"}</b>
                  <span className="text-[13px] font-semibold text-subtle">{english ? "Try other words." : "Өөр үгээр хайж үзнэ үү."}</span>
                </div>
              ) : (
                results.map((page, i) => (
                  <button
                    key={page.slug}
                    type="button"
                    onClick={() => go(page.slug)}
                    onMouseEnter={() => setCursor(i)}
                    className={cn(
                      groupOf(page.group).tone,
                      "flex w-full items-center gap-3 rounded-xl px-2.5 py-[9px] text-start text-foreground",
                      i === cursor && "bg-[var(--tone-soft)]",
                    )}
                  >
                    <i
                      aria-hidden
                      className="relative size-[30px] shrink-0 rounded-[9px] border border-[var(--tone-line)] bg-[var(--tone-soft)] after:absolute after:inset-2.5 after:rounded-[3px] after:bg-[var(--tone-fg)]"
                    />
                    <span className="min-w-0">
                      <b className="block text-[14.5px] font-extrabold">{name(page)}</b>
                      <small className="block truncate text-[12.5px] font-semibold text-subtle">{english ? page.subEn : page.sub}</small>
                    </span>
                    <em className="ms-auto text-xs font-bold whitespace-nowrap text-[var(--tone-ink)] not-italic">
                      {groupName(page.group)}
                      {page.minutes ? ` · ${page.minutes} ${min}` : ""}
                    </em>
                  </button>
                ))
              )}
            </div>
            <div className="flex gap-4 border-t border-line bg-background-subtle px-4 py-2.5 text-xs font-semibold text-subtle">
              <span>↑ ↓ {english ? "choose" : "сонгох"}</span>
              <span>↵ {english ? "open" : "нээх"}</span>
              <span>Esc {english ? "close" : "хаах"}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
