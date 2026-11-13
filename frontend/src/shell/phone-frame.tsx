"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The phone's frame, as the 2026-10 mobile prototype («Mobile App — нэгдсэн
// prototype») draws it for the console and a workspace alike: a bar with the
// brand's mark (it opens the menu), the workspace's name and the bell (on a
// workspace, the account menu, whose row opens the sheet that changes it); the work area; the places along the bottom; the
// menu as a drawer from the left, opened by the brand's mark — who is signed in, the workspace, the
// screens in groups, the dark mode and signing out, the version — and the
// workspace sheet. What goes in it is the caller's (features/console/console-phone,
// shell/workspace-phone).

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Menu, Moon, X } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, Sheet, SheetContent, SheetTitle, cn } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { PhoneBarProvider, type PhoneBar } from "@/shared/phone-bar";
import { PhoneSwitch } from "@/shared/phone-ui";
import { tabPill, tabPillItem, tabPillOff, tabPillRaised } from "@/shared/tab-pill";
import { api } from "@/shell/api";
import { useOptionalTheme } from "@/shell/theme";

export type PhoneWorkspace = { key: string; initials: string; name: string; role: string; on: boolean; onPick: () => void };
export type PhoneMenuItem = {
  href: string;
  label: string;
  icon: ReactNode;
  on: boolean;
  badge?: ReactNode;
  children?: { href: string; label: string; on: boolean }[];
};
export type PhoneMenuGroup = { heading: string; items: PhoneMenuItem[] };
export type PhonePlace = { href: string; label: string; full?: string; icon: ReactNode; on: boolean };

/**
 * A phone's work area: every button and tab at least 44px tall, so a finger
 * finds it, a tab's name in its middle, and a table's rows as stacked cards —
 * the first cell across the top, the rest under it — rather than a grid to
 * scroll sideways; a row of four figures two by two.
 */
const TAP_TARGETS = [
  // The page's blocks keep their height: the area scrolls, it does not squeeze them to fit.
  "[&>*]:shrink-0 [&_[data-slot=button]]:min-h-11 [&_[data-slot=tabs-list]]:h-auto! [&_[data-slot=tabs-list]]:w-full",
  "[&_[role=tab]]:min-h-11 [&_[role=tab]]:flex-1 [&_[role=tab]]:justify-center",
  // A tab bar looks like the prototype's sub-tabs (shared/phone-ui PhoneSubTabs): pills in a white track.
  "[&_[data-slot=tabs-list]]:gap-1 [&_[data-slot=tabs-list]]:rounded-full! [&_[data-slot=tabs-list]]:border [&_[data-slot=tabs-list]]:border-line [&_[data-slot=tabs-list]]:bg-surface! [&_[data-slot=tabs-list]]:p-1! [&_[data-slot=tabs-list]]:shadow-none!",
  "[&_[role=tab]]:h-10! [&_[role=tab]]:min-h-10! [&_[role=tab]]:rounded-full! [&_[role=tab]]:text-[13px]! [&_[role=tab]]:font-semibold [&_[role=tab]]:text-muted [&_[role=tab]]:shadow-none! [&_[role=tab]]:after:hidden!",
  "[&_[role=tab][aria-selected=true]]:bg-accent-soft! [&_[role=tab][aria-selected=true]]:font-bold [&_[role=tab][aria-selected=true]]:text-accent-subtle-foreground!",
  "[&_table]:block [&_thead]:hidden [&_tbody]:block [&_tr]:flex [&_tr]:flex-wrap [&_tr]:items-center [&_tr]:gap-x-3 [&_tr]:gap-y-2",
  "[&_tr]:px-4 [&_tr]:py-3 [&_td]:p-0! [&_td]:h-auto [&_td:first-child]:basis-full",
  "[&_[class~='xl:grid-cols-4']]:grid-cols-2 [&_[class~='xl:grid-cols-4']]:gap-3",
  // …and a card that spans two of them from md spans the row here too.
  "[&_[class~='xl:grid-cols-4']>[class~='md:col-span-2']]:col-span-2",
].join(" ");

export function PhoneFrame({
  workspaces,
  workspace,
  user,
  menu,
  places,
  bell,
  banners,
  children,
}: {
  /** title/sub: the bar's two lines when not the platform's name over the workspace (an organisation's). */
  workspace: { initials: string; name: string; role: string; title?: string; sub?: string };
  workspaces: PhoneWorkspace[];
  user: { initials: string; name: string; sub: string };
  menu: PhoneMenuGroup[];
  places: PhonePlace[];
  /** The bar's right end; given as a function, it is handed the way to open the workspace sheet. */
  bell: ReactNode | ((switchWorkspace: () => void) => ReactNode);
  /** Signing out is the account menu's (the bell slot); kept for callers that still pass it. */
  onLogout?: () => void;
  banners?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const theme = useOptionalTheme();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  // A sub-screen's way back and title (shared/phone-ui PhoneBack), shown in place of the mark and the workspace.
  const [screenBar, setBar] = useState<{ current: PhoneBar } | null>(null);
  const router = useRouter();
  // A screen deeper than a place or a menu row (a record opened from a list, a card's own page) has a way
  // back without asking for one: to where the person came from, its title read off its heading.
  const roots = [
    ...places.map((place) => place.href),
    ...menu.flatMap((group) => group.items.flatMap((item) => [item.href, ...(item.children ?? []).map((c) => c.href)])),
  ].map((href) => href.split("?")[0]);
  // "/" is a host's front page (the console's and the developer site's are
  // rewritten there, proxy.ts), never a screen below one.
  const deep = pathname !== "/" && !roots.includes(pathname);
  // «Харилцагчид» is the whole screen, as Messenger: its own title is the bar; the menu and the account are the tabs'.
  const bare = pathname === "/account/messages";
  const [heading, setHeading] = useState("");
  useEffect(() => {
    const main = scroller.current;
    if (!deep || !main) return;
    // The heading's own words, not a badge or count drawn inside it.
    const read = () => {
      // A screen without an h1 (a page of cards) is named by its first heading.
      const h1 = main.querySelector("h1") ?? main.querySelector("h2");
      const own = [...(h1?.childNodes ?? [])]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join("")
        .trim();
      setHeading(own || (h1?.firstElementChild?.textContent ?? h1?.textContent ?? "").trim());
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(main, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [deep, pathname]);
  const up = pathname.slice(0, pathname.lastIndexOf("/")) || "/";
  const bar =
    screenBar ??
    (deep
      ? {
          current: {
            title: heading,
            label: t("web.phone.back"),
            onClick: () => (window.history.length > 1 ? router.back() : router.push(up)),
          },
        }
      : null);
  const trigger = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLElement>(null);
  // A place chosen: the drawer and the sheet go, and the new page opens at its top.
  useEffect(() => {
    setMenuOpen(false);
    setSheetOpen(false);
    scroller.current?.scrollTo(0, 0);
  }, [pathname]);
  const [health, setHealth] = useState<{ version?: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (menuOpen && !health)
      void api.platformHealth?.().then((h) => h && setHealth({ version: h.platform_version || h.version, ok: h.status === "ok" }));
  }, [menuOpen, health]);
  const dark = theme?.mode === "dark";
  const badge = (on: boolean) =>
    cn(
      "grid h-[22px] min-w-[22px] place-items-center rounded-full px-[7px] font-mono text-[11px] font-bold",
      on ? "bg-surface text-accent-subtle-foreground" : "bg-background-muted text-muted",
    );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {banners}
      {/* The phone's two bars: the header in the brand's blue, the sections a frosted pill floating over the foot. */}
      <header
        className={cn(
          "flex shrink-0 items-center gap-2.5 border-b border-accent bg-accent px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3",
          bare && "hidden",
        )}
      >
        {bar ? (
          <>
            {bar.current.href ? (
              <Link
                href={bar.current.href}
                aria-label={bar.current.label}
                className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted [&>svg]:size-5"
              >
                <ChevronLeft aria-hidden />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => bar.current.onClick?.()}
                aria-label={bar.current.label}
                className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted [&>svg]:size-5"
              >
                <ChevronLeft aria-hidden />
              </button>
            )}
            <h1 className="m-0 min-w-0 flex-1 truncate text-[17px] font-extrabold tracking-[-0.01em] text-on-accent">
              {bar.current.title}
            </h1>
          </>
        ) : (
          <>
            {/* The brand's mark opens the menu, a drawer from the left (its ☰ badge says so). */}
            <button
              ref={trigger}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t("web.phone.open_menu")}
              aria-expanded={menuOpen}
              className="relative -ms-1 grid size-12 shrink-0 place-items-center rounded-[14px]"
            >
              {/* The workspace's letters, as its card in the account menu. */}
              <span className="grid size-10 place-items-center rounded-full bg-surface text-[13px] font-extrabold text-accent">
                {workspace.initials}
              </span>
              <span
                aria-hidden
                className="absolute right-0 bottom-0.5 grid size-[18px] place-items-center rounded-full border border-line-strong bg-surface text-foreground [&>svg]:size-2.5"
              >
                <Menu strokeWidth={3} />
              </span>
            </button>
            {/* The brand's name and, under it, the workspace (as contract.mn's bar); changing it is the account menu's card. */}
            <span className="flex min-w-0 flex-1 flex-col leading-tight text-on-accent">
              {/* A person's own: the platform's name over the workspace; an organisation: its name over the rest. */}
              <b className="truncate text-[17px] font-extrabold tracking-[-0.01em]">{workspace.title ?? brand.name}</b>
              <span className="truncate text-xs font-semibold opacity-85">{workspace.sub ?? workspace.name}</span>
            </span>
          </>
        )}
        <span className="flex shrink-0 gap-2 [&>*]:size-11! [&>*]:rounded-[12px]! [&>*]:border! [&>*]:border-on-accent/30! [&>*]:bg-on-accent/15! [&>*]:text-on-accent! [&>*_svg]:size-5!">
          {typeof bell === "function" ? bell(() => setSheetOpen(true)) : bell}
        </span>
      </header>

      <main
        ref={scroller}
        id="main"
        data-work-area
        tabIndex={-1}
        className={cn(
          "relative flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto pb-[calc(7rem+env(safe-area-inset-bottom))]",
          bare ? "pt-[env(safe-area-inset-top)]" : "px-4 pt-5",
          TAP_TARGETS,
        )}
      >
        <PhoneBarProvider value={setBar}>{children}</PhoneBarProvider>
      </main>

      <nav aria-label={t("web.label.apps")} className={tabPill}>
        {places.map((place) => (
          <Link
            key={place.href}
            href={place.href}
            aria-label={place.full}
            aria-current={place.on ? "page" : undefined}
            className={cn(tabPillItem, place.on ? cn(tabPillRaised, "bg-accent-soft text-accent-subtle-foreground") : tabPillOff)}
          >
            <span aria-hidden className="contents">
              {place.icon}
            </span>
            <span className="max-w-full truncate">{place.label}</span>
          </Link>
        ))}
      </nav>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          showClose={false}
          aria-describedby={undefined}
          returnFocusTo={trigger}
          className="flex w-[318px] max-w-[85vw] flex-col overflow-hidden rounded-e-[28px] border-0 bg-surface p-0 shadow-[16px_0_40px_rgb(15_26_74/22%)]"
        >
          <SheetTitle className="sr-only">{t("web.phone.menu")}</SheetTitle>
          <div className="flex flex-col gap-3.5 border-b border-line bg-accent-soft px-4 pt-[max(20px,env(safe-area-inset-top))] pb-4 dark:bg-background-subtle">
            <div className="flex items-start gap-3">
              <span className="relative grid size-[52px] shrink-0 place-items-center rounded-full border border-accent-border bg-surface text-[17px] font-extrabold text-accent-subtle-foreground dark:border-accent/40">
                {user.initials}
                <span
                  aria-hidden
                  className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-accent-soft bg-success-solid"
                />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-[3px] pt-0.5">
                <b className="truncate text-base font-extrabold">{user.name}</b>
                <span className="truncate text-xs text-subtle">{user.sub}</span>
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={t("web.phone.close_menu")}
                className="-me-1 -mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-muted [&>svg]:size-5"
              >
                <X aria-hidden />
              </button>
            </div>
          </div>

          <nav aria-label={t("web.phone.menu")} className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2.5 py-3.5">
            {menu.map((group, index) => (
              <div key={group.heading} className="flex flex-col gap-0.5">
                <span
                  className={cn(
                    "px-2.5 pb-2 text-[11px] font-extrabold tracking-[0.08em] text-subtle uppercase dark:text-subtle",
                    index ? "pt-[18px]" : "pt-0.5",
                  )}
                >
                  {group.heading}
                </span>
                {group.items.map((item) => (
                  <div key={item.href} className="flex flex-col gap-0.5">
                    <Link
                      href={item.href}
                      aria-current={item.on ? "page" : undefined}
                      className={cn(
                        "flex h-12 items-center gap-3 rounded-[14px] ps-2 pe-2.5 text-sm",
                        item.on ? "bg-accent-soft font-bold text-accent-subtle-foreground" : "font-semibold text-muted",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-[10px] [&_svg]:size-4",
                          item.on ? "bg-surface" : "bg-background-muted",
                        )}
                      >
                        {item.icon}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.badge !== undefined ? <span className={badge(item.on && !item.children)}>{item.badge}</span> : null}
                      {item.children ? <ChevronDown className="size-4 shrink-0" aria-hidden /> : null}
                    </Link>
                    {item.children?.map((child) => (
                      <div key={child.href} className="ms-[23px] border-s-2 border-line ps-3">
                        <Link
                          href={child.href}
                          aria-current={child.on ? "page" : undefined}
                          className={cn(
                            "flex h-[42px] w-full items-center rounded-[10px] px-3 text-sm",
                            child.on
                              ? "bg-accent-soft font-bold text-accent-subtle-foreground shadow-[inset_3px_0_0_var(--accent-subtle-foreground)] dark:bg-accent-soft"
                              : "font-semibold text-subtle",
                          )}
                        >
                          {child.label}
                        </Link>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </nav>

          <div className="flex flex-col gap-2.5 border-t border-line px-3.5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={dark}
                onClick={() => theme?.updateTheme({ mode: dark ? "light" : "dark" })}
                className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[13px] font-semibold text-muted [&>svg]:size-4"
              >
                <Moon aria-hidden />
                <span className="flex-1 text-start">{t("web.phone.dark")}</span>
                <PhoneSwitch on={dark} small />
              </button>
            </div>
            <span className="flex items-center gap-2 ps-0.5">
              <span
                aria-hidden
                className={cn("size-2 shrink-0 rounded-full", health && !health.ok ? "bg-warning-solid" : "bg-success-solid")}
              />
              <span className="truncate font-mono text-[11px] font-semibold text-subtle">
                {brand.name}
                {health?.version ? ` v${health.version}` : ""}
                {health?.ok ? ` · ${t("web.phone.all_well")}` : ""}
              </span>
            </span>
          </div>
        </SheetContent>
      </Sheet>

      {/* Changing the workspace: a popup in the middle, as a distribution's (contract.mn) does. */}
      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent {...keepTypedInput()} className="max-h-[85dvh] w-[calc(100vw-32px)] max-w-md overflow-y-auto rounded-[24px] p-5">
          <DialogHeader>
            <DialogTitle>{t("web.phone.choose_workspace")}</DialogTitle>
          </DialogHeader>
          <p className="m-0 text-sm text-subtle">{t("web.phone.choose_workspace_hint")}</p>
          <div className="flex flex-col gap-2">
            {workspaces.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setSheetOpen(false);
                  if (!item.on) item.onPick();
                }}
                className={cn(
                  "flex min-h-16 items-center gap-3 rounded-2xl border px-3.5 text-start text-foreground",
                  item.on ? "border-accent-border bg-accent-soft dark:border-accent/40" : "border-line bg-surface",
                )}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-accent-border bg-surface text-[13px] font-extrabold text-accent-subtle-foreground dark:border-accent/40">
                  {item.initials}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="truncate text-[15px] font-bold">{item.name}</b>
                  <span className="truncate text-xs text-subtle">{item.role}</span>
                </span>
                {item.on ? (
                  <Check className="size-5 shrink-0 text-accent" aria-hidden />
                ) : (
                  <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
                )}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
