"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Харилцаа»'s one frame, every tab drawn in it (the 2026-11 design): the title,
// the five tabs under it with the open tab's filters at the row's end, then a card of two
// columns — on the left a search, the tab's own button and the list; on the
// right what is open. On a phone one column: the list, or what is open.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Inbox, MessageCircle, Search, Send, Sparkles, type LucideIcon } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { MESSAGES_READ, getUnreadMessages } from "@/shared/api/messages";
import { useI18n, type TranslationKey } from "@/shared/i18n";

export const TABS: { href: string; label: TranslationKey; sub: TranslationKey; icon: LucideIcon; home?: boolean }[] = [
  { href: "/account/messages", label: "messages.view.chats", sub: "messages.sub.chats", icon: MessageCircle },
  { href: "/account/messages/inbox", label: "web.inbox.title", sub: "messages.sub.inbox", icon: Inbox },
  { href: "/account/messages/outbox", label: "web.inbox.sent", sub: "messages.sub.outbox", icon: Send },
  { href: "/account/messages/notifications", label: "web.notifications.title", sub: "messages.sub.notifications", icon: Bell },
  // A home's only: what the person's AI assistants sent.
  { href: "/account/messages/received", label: "home.received.title", sub: "messages.sub.received", icon: Sparkles, home: true },
];

/** A frame that draws the tabs as its own menu (the board's, features/board/board-shell): the card leaves them out. */
export const MessagesTabsBeside = createContext(false);

/** The conversations not read yet: asked again when one is read. */
export function useUnread() {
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
  return unread;
}

/** The tabs' and the filters' look, one for both: a white track, the one chosen a soft pill. */
// Tabs as square tiles in a pale track: the chosen one on the accent's wash with its name, the rest
// white (an icon-only tile where the tab has an icon — MessagesTabs).
export const segTrack = "flex gap-1.5 rounded-2xl bg-background-muted p-1.5";
export const segItem = (on: boolean) =>
  cn(
    "relative flex h-10 shrink-0 items-center justify-center gap-2 rounded-[12px] border px-3.5 text-[13px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
    on
      ? "border-accent/40 bg-accent-soft font-semibold text-accent-subtle-foreground"
      : "border-line bg-surface font-medium text-foreground hover:bg-background-subtle",
  );

/** The five tabs over the card, each its icon and name; the conversations' with their unread count. */
function MessagesTabs({ home }: { home: boolean }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const unread = useUnread();
  return (
    <nav aria-label={t("messages.view.title")} className={cn(segTrack, "max-w-full self-start")}>
      {TABS.filter((tab) => home || !tab.home).map((tab) => {
        const on = pathname === tab.href;
        const count = tab.href === "/account/messages" ? unread : 0;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={on ? "page" : undefined}
            aria-label={on ? undefined : t(tab.label)}
            title={on ? undefined : t(tab.label)}
            className={cn(segItem(on), "[&>svg]:size-[18px]", !on && "w-10 px-0")}
          >
            <tab.icon aria-hidden />
            {/* The chosen tab says its name; the others are their icon (the name is their label). */}
            {on ? t(tab.label) : null}
            {count > 0 ? (
              <span
                className={cn(
                  "grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-on-accent",
                  !on && "absolute -top-1.5 -right-1.5",
                )}
              >
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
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
  heading,
  list,
  detail,
  showDetail,
}: {
  /** The list's own title over the search, its button beside it (a messenger's «Чат»). */
  heading?: string;
  /** The person's own home: the AI tab is theirs. */
  home: boolean;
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
  const beside = useContext(MessagesTabsBeside);
  const pathname = usePathname();
  // Where the tabs are a side menu, the title is the tab that is open and what it holds, as a settings screen names its part.
  const open = beside ? TABS.find((tab) => tab.href === pathname) : undefined;
  return (
    <div className="flex w-full flex-col gap-5">
      {/* The open tab's filters at the end of the tabs' row; where the tabs are a side menu (the board's), beside the title. */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[28px] font-bold tracking-tight text-foreground">{t(open?.label ?? "messages.view.title")}</h1>
          {open ? <span className="text-[13.5px] text-subtle">{t(open.sub)}</span> : null}
        </div>
        {beside && filters ? <div className="ms-auto">{filters}</div> : null}
      </div>
      {beside ? null : (
        <div className="flex flex-wrap items-center gap-3">
          <MessagesTabs home={home} />
          {filters ? <div className="ms-auto">{filters}</div> : null}
        </div>
      )}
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
