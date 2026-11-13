"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Харилцагчид»'s one frame (the 2026-11 design): the title with the page's filters at its end, then a
// card of two columns — on the left a search, the page's own button and the list; on the right what is
// open. On a phone one column: the list, or what is open. No tabs: the partners and the requests are
// filters of the messenger's list, the notifications and the AI's are on the head.

import { createContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { useI18n, type TranslationKey } from "@/shared/i18n";

// The pages reached from the frame's head (the bell, the AI's mark): each names itself; the rest is «Харилцагчид».
const PAGES: Record<string, { label: TranslationKey; sub: TranslationKey }> = {
  "/account/messages/notifications": { label: "web.notifications.title", sub: "messages.sub.notifications" },
  "/account/messages/received": { label: "home.received.title", sub: "messages.sub.received" },
};

/** Kept for the distributions that provide it (contract.mn's focus frame): «Мессеж» has no tabs to draw beside now. */
export const MessagesTabsBeside = createContext(false);

/** The tabs' and the filters' look, one for both: a white track, the one chosen a soft pill. */
export const segTrack = "flex gap-1.5 rounded-2xl bg-background-muted p-1.5";
export const segItem = (on: boolean) =>
  cn(
    "relative flex h-10 shrink-0 items-center justify-center gap-2 rounded-[12px] border px-3.5 text-[13px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
    on
      ? "border-accent/40 bg-accent-soft font-semibold text-accent-subtle-foreground"
      : "border-line bg-surface font-medium text-foreground hover:bg-background-subtle",
  );

export function MessagesShell({
  label,
  filters,
  search,
  onSearch,
  placeholder,
  action,
  heading,
  list,
  detail,
  showDetail,
}: {
  /** The list's own title over the search, its button beside it (a messenger's «Чат»). */
  heading?: string;
  /** What the list is, for a screen reader. */
  label: string;
  /** The tab's filters, at the end of the tabs' row (beside the title where the tabs are a side menu). */
  filters?: ReactNode;
  search: string;
  onSearch: (value: string) => void;
  placeholder?: string;
  /** The tab's own button beside the search (a new conversation, read them all). */
  action?: ReactNode;
  list: ReactNode;
  detail: ReactNode;
  /** On a phone, the open item takes the list's place. */
  showDetail: boolean;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const open = PAGES[pathname];
  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[28px] font-bold tracking-tight text-foreground">{t(open?.label ?? "messages.view.title")}</h1>
          {open ? <span className="text-[13.5px] text-subtle">{t(open.sub)}</span> : null}
        </div>
        {filters ? <div className="ms-auto">{filters}</div> : null}
      </div>
      <div className="grid h-[calc(100dvh-16rem)] min-h-[28rem] overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-[360px_minmax(0,1fr)]">
        <section aria-label={label} className={cn("min-h-0 flex-col border-line md:flex md:border-r", showDetail ? "hidden" : "flex")}>
          <div className={cn("flex flex-col gap-3 px-[18px] pt-[18px] pb-3", !heading && "border-b border-line")}>
            {heading ? (
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-2xl font-bold text-foreground">{heading}</h2>
                {action}
              </div>
            ) : null}
            <div className="flex gap-2">
              <label className="relative flex-1">
                <span className="sr-only">{placeholder ?? t("base.action.search")}</span>
                <Search className="pointer-events-none absolute top-3 left-3 size-4 text-subtle" aria-hidden />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => onSearch(e.target.value)}
                  placeholder={placeholder ?? t("base.action.search")}
                  className="h-10 w-full rounded-full border-0 bg-background-muted pr-3 pl-9 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              {heading ? null : action}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">{list}</div>
        </section>
        <section className={cn("min-h-0 min-w-0 flex-col", showDetail ? "flex" : "hidden md:flex")}>{detail}</section>
      </div>
    </div>
  );
}

/** When, short, as the lists show it: the time today, the day this year, the date before. */
export function shortWhen(at: string): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  if (d.toDateString() === now.toDateString()) return `${two(d.getHours())}:${two(d.getMinutes())}`;
  const day = `${two(d.getMonth() + 1)}.${two(d.getDate())}`;
  return d.getFullYear() === now.getFullYear() ? day : `${d.getFullYear()}.${day}`;
}

/** A row of a list in the frame: picked, it is tinted. */
export const rowClass = (on: boolean) =>
  cn(
    "flex w-full items-center gap-3 rounded-xl p-3 text-start text-foreground outline-none hover:bg-background-subtle focus-visible:ring-2 focus-visible:ring-ring",
    on && "bg-accent-soft hover:bg-accent-soft",
  );

/** What the right column shows when nothing is open, or a list is empty. */
export function MessagesEmpty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-background-subtle p-10 text-center">
      <span aria-hidden className="grid size-16 place-items-center rounded-[18px] border border-line bg-surface text-accent [&>svg]:size-7">
        {icon}
      </span>
      <b className="text-lg text-foreground">{title}</b>
      {text ? <p className="m-0 max-w-[380px] text-sm leading-relaxed text-subtle">{text}</p> : null}
      {action}
    </div>
  );
}

/** The open item's head: its mark, name and line, and what sits at the end. */
export function MessagesHead({
  mark,
  title,
  sub,
  end,
  onBack,
}: {
  mark: ReactNode;
  title: string;
  sub?: ReactNode;
  end?: ReactNode;
  onBack?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex h-[72px] flex-none items-center gap-3 border-b border-line px-5">
      {onBack ? (
        <button type="button" onClick={onBack} className="text-sm font-semibold text-accent md:hidden">
          ← {t("messages.action.back")}
        </button>
      ) : null}
      {mark}
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-semibold text-foreground">{title}</div>
        {sub ? <div className="truncate text-xs text-subtle">{sub}</div> : null}
      </div>
      {end}
    </div>
  );
}

/** A round face for a party with no picture: its initials on a colour its name always gets. */
export function Face({ name, size = 40, className }: { name: string; size?: number; className?: string }) {
  const letters =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)!) | 0;
  return (
    <span
      aria-hidden
      className={cn("grid flex-none place-items-center rounded-full font-bold text-white select-none", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36), background: `hsl(${Math.abs(hash) % 360} 52% 46%)` }}
    >
      {letters}
    </span>
  );
}

/** Initials on a round mark, as the design names a party. */
export function Initials({ name }: { name: string }) {
  return <Face name={name} />;
}
