"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мессеж»'s one frame, every tab drawn in it (the 2026-11 design): the title
// with the tab's filters beside it, then a card of two columns — on the left a
// search, the tab's own button, the five tabs as icons and the list; on the
// right what is open. On a phone one column: the list, or what is open.

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Inbox, MessageCircle, Search, Send, Sparkles, type LucideIcon } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { MESSAGES_READ, getUnreadMessages } from "@/shared/api/messages";
import { useI18n, type TranslationKey } from "@/shared/i18n";

const TABS: { href: string; label: TranslationKey; icon: LucideIcon; home?: boolean }[] = [
  { href: "/account/messages", label: "messages.view.title", icon: MessageCircle },
  { href: "/account/messages/inbox", label: "web.inbox.title", icon: Inbox },
  { href: "/account/messages/outbox", label: "web.inbox.sent", icon: Send },
  { href: "/account/messages/notifications", label: "web.notifications.title", icon: Bell },
  // A home's only: what the person's AI assistants sent.
  { href: "/account/messages/received", label: "home.received.title", icon: Sparkles, home: true },
];

/** The five tabs as icons, each with its name on hover; the conversations' with their unread count. */
function MessagesTabs({ home }: { home: boolean }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    const ask = () =>
      getUnreadMessages().then(
        (r) => setUnread(r.count),
        () => undefined,
      );
    ask();
    window.addEventListener(MESSAGES_READ, ask);
    return () => window.removeEventListener(MESSAGES_READ, ask);
  }, []);
  const tabs = TABS.filter((tab) => home || !tab.home);
  return (
    <nav
      aria-label={t("messages.view.title")}
      className="grid gap-1 rounded-xl bg-background-muted p-1"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((tab) => {
        const on = pathname === tab.href;
        const count = tab.href === "/account/messages" ? unread : 0;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-label={t(tab.label)}
            aria-current={on ? "page" : undefined}
            className={cn(
              "group relative flex h-11 items-center justify-center rounded-[9px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on ? "bg-surface text-accent shadow-sm" : "text-subtle hover:text-foreground",
            )}
          >
            <tab.icon className="size-5" aria-hidden />
            {count > 0 ? (
              <span className="absolute top-1 right-2 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent">
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
            <span
              aria-hidden
              className="pointer-events-none absolute top-[calc(100%+8px)] left-1/2 z-10 -translate-x-1/2 rounded-lg bg-foreground px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {t(tab.label)}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function MessagesShell({
  home,
  label,
  filters,
  search,
  onSearch,
  placeholder,
  action,
  list,
  detail,
  showDetail,
}: {
  /** The person's own home: the AI tab is theirs. */
  home: boolean;
  /** What the list is, for a screen reader. */
  label: string;
  /** The tab's filters, beside the title. */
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
  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-[28px] font-bold tracking-tight text-foreground">{t("messages.view.title")}</h1>
        {filters}
      </div>
      <div className="grid h-[calc(100dvh-13rem)] min-h-[28rem] overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-[360px_minmax(0,1fr)]">
        <section aria-label={label} className={cn("min-h-0 flex-col border-line md:flex md:border-r", showDetail ? "hidden" : "flex")}>
          <div className="flex flex-col gap-3 border-b border-line px-[18px] pt-[18px] pb-3">
            <div className="flex gap-2">
              <label className="relative flex-1">
                <span className="sr-only">{placeholder ?? t("base.action.search")}</span>
                <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-subtle" aria-hidden />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => onSearch(e.target.value)}
                  placeholder={placeholder ?? t("base.action.search")}
                  className="h-11 w-full rounded-[10px] border border-line bg-background-subtle pr-3 pl-9 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              {action}
            </div>
            <MessagesTabs home={home} />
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

/** Initials on a round mark, as the design names a party. */
export function Initials({ name, square }: { name: string; square?: boolean }) {
  const letters =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-10 flex-none place-items-center bg-accent-soft text-[13px] font-bold text-accent",
        square ? "rounded-[10px]" : "rounded-full",
      )}
    >
      {letters}
    </span>
  );
}
