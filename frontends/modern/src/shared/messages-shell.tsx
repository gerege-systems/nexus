"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Харилцагчид»'s one frame, as Messenger's: the whole screen in two columns — on the left the title with
// its buttons, a search, the partners' faces, the filters and the list; on the right what is open. On a
// phone one column, edge to edge: the list, or what is open. No tabs: the partners and the requests are
// filters of the messenger's list, the notifications and the AI's are on the head.

import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Bell, Inbox, MessageCircle, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { MenuFootSlot, MenuHead, menuSub, menuTitle, titleRow, useMenuFold, useMenuSlot } from "@/shared/board-side";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { MyNotification } from "@/shared/api/client";

// The pages reached from the frame's head (the bell, the AI's mark): each names itself; the rest is «Харилцагчид».
const PAGES: Record<string, { label: TranslationKey; sub: TranslationKey }> = {
  "/account/messages/notifications": { label: "web.notifications.title", sub: "messages.sub.notifications" },
  "/account/messages/received": { label: "home.received.title", sub: "messages.sub.received" },
};

/** «Харилцаа»'s three pages, as an organisation's left menu lists them (shell/org-sections platform_messages). */
const ROWS: { path: string; label: TranslationKey; icon: ReactNode }[] = [
  { path: "", label: "messages.view.chat", icon: <MessageCircle aria-hidden /> },
  { path: "/notifications", label: "web.notifications.title", icon: <Bell aria-hidden /> },
  { path: "/received", label: "home.received.title", icon: <Inbox aria-hidden /> },
];

/** A partner conversation's other side, for a distribution's own action on them. */
export type PartnerSide = {
  name: string;
  kind?: "organisation" | "personal";
  /**
   * Where it is drawn: floating over the thread's messages, top right (a round button with its label under it;
   * asking for details is the right panel's since 2026-11-22); floating over the partner's card. "composer" is no
   * longer drawn (2026-11-14).
   */
  where?: "float" | "card" | "composer";
};
/**
 * A distribution's own action on a partner (contract.mn's «Гэрээ»): floating over the thread's messages and over
 * the partner's card. Nothing is drawn where no distribution provides it.
 */
export const PartnerAction = createContext<((side: PartnerSide) => ReactNode) | null>(null);
/** A distribution's own card on a partner, in a partner thread's ⓘ panel under their name (contract.mn's
 * «Талуудын мэдээлэл»: what they shared, what a contract lacks). */
export const PartnerInfo = createContext<((side: PartnerSide) => ReactNode) | null>(null);

/** A distribution's own filter of the list: its chip after the core's, its list in the column, the one picked beside it. */
export type MessengerFilter = {
  /** In the address (?f=key, the one picked ?r=); not one of the core's. */
  key: string;
  label: string;
  /** Its icon in the tray (shown alone while another filter is); without one, its name stays. */
  icon?: ReactNode;
  /** A number on the chip (what waits), read as a hook: it may ask the API. */
  useCount?: () => number;
  List: ComponentType<{ query: string; picked: string; onPick: (key: string) => void }>;
  /** Drawn when one is picked; on a phone it takes the list's place, `onBack` returns. */
  Detail: ComponentType<{ picked: string; onBack: () => void }>;
};
/**
 * The list's filters as a distribution has them (contract.mn's «Гэрээ»): the core's it leaves out (`hide`), and
 * its own after them. The core's messenger stays messages, partners, shared details and requests; a business
 * (contracts, orders …) comes in only through this and PartnerAction / PartnerInfo.
 */
/**
 * An app's own card for a request it sent the person (a notification that asks something): what it is in
 * full and the buttons that do it right there, drawn in place of the facts and «Аппад нээх». null for a
 * request the app has no card for. `done` is called once it is answered (it is then marked read).
 */
export const RequestPanel = createContext<((ask: MyNotification, done: () => void) => ReactNode) | null>(null);

/** An app's card in a conversation (a contract with that partner): at its moment among the messages. */
export type ThreadCard = { key: string; at: string; node: ReactNode };

/**
 * An app's cards in a conversation — its contracts, asks and answers with that partner, each with its own
 * buttons — so all that passes between the two is in one place, as the messages are. A hook (it may load):
 * the same function on every render. `party_id` is the partner's workspace (a partner conversation's).
 */
export const ThreadCards = createContext<((c: PartyConversation) => ThreadCard[]) | null>(null);

/** A conversation as the apps' slots see it: which partner it is with (partyOf). */
export type PartyConversation = { id: string; kind: string; party_id?: string };

/**
 * An app's own parts of a conversation (a hook, the same function every render): `top`, under the head —
 * what is open with this partner now (a contract and how far it is); `actions`, over the composer — what is
 * the reader's turn to do (approve, sign).
 */
export const ThreadSlots = createContext<((c: PartyConversation) => { top?: ReactNode; actions?: ReactNode }) | null>(null);

/**
 * An app's marks on the conversation list (a hook): `tag(c)`, a row's state under its last message («Таны ээлж
 * · ноорог батлах»); `turn`, what waits on the reader across all of them, over the list.
 */
export const ConversationMarks = createContext<(() => { tag: (c: PartyConversation) => ReactNode; turn?: ReactNode }) | null>(null);

/**
 * Which partner an app's request is with (the partner's workspace, as GET /partners' party_id), so «Хүсэлт»
 * opens it in that partner's conversation, where the app's card for it is; null keeps it on its own.
 */
export const RequestPartner = createContext<((ask: MyNotification) => Promise<string | null>) | null>(null);

/**
 * An app's part in a request for details once it is all shared (design А6, contract.mn's «гэрээнд орлоо»): on the
 * asker's card, `note` and `action` in place of the core's footer; `chip` after the chat's line «{Name} N мэдээллээ
 * хуваалцлаа». A plain function, not a hook (called for each request); null keeps the core's own.
 */
export const ShareFoot = createContext<
  | ((s: {
      party_id: string;
      codes: string[];
      done: boolean;
      mine: boolean;
    }) => { note?: ReactNode; action?: ReactNode; chip?: string } | null)
  | null
>(null);

export const MessengerFilters = createContext<{ hide?: ("unread" | "partners" | "requests")[]; filters?: MessengerFilter[] }>({});

export function MessagesShell({
  label,
  sub,
  search,
  onSearch,
  placeholder,
  action,
  rail,
  top,
  list,
  detail,
  showDetail,
}: {
  /** What the list is, for a screen reader. */
  label: string;
  /** A line under the list's title («5 харилцагч»). */
  sub?: string;
  search: string;
  onSearch: (value: string) => void;
  placeholder?: string;
  /** The list's own buttons at the end of its title (a new conversation, read them all). */
  action?: ReactNode;
  /** Under «Харилцаа»'s pages in the shell's own left menu (from xl, where the frame has none): the screen's filters. */
  rail?: ReactNode;
  /** What sits between the search and the list (the partners' faces, the filters). */
  top?: ReactNode;
  list: ReactNode;
  detail: ReactNode;
  /** On a phone, the open item takes the list's place. */
  showDetail: boolean;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  // An organisation's are at /org/<slug>/messages/…, the same pages.
  // No left menu to hold «Харилцаа»'s pages: the shell draws its own (an organisation's are at /org/<slug>/messages).
  const own = !useMenuSlot();
  // Folded to its icons, or open, as every left menu (one choice), where the frame gives its menus a foot to fold from.
  const foot = useContext(MenuFootSlot);
  const [menuOpen, toggle] = useMenuFold(own && !!foot);
  const folded = own && !!foot && !menuOpen;
  const base = (pathname ?? "").match(/^\/org\/[^/]+\/messages/)?.[0] ?? "/account/messages";
  const open = PAGES[(pathname ?? "").replace(/^\/org\/[^/]+\/messages/, "/account/messages")];
  // As Messenger: the whole screen, the title on the list itself — on a phone edge to edge, no card around it.
  // The title and its line as the left menu's and the right panel's (shared/board-side MenuHead): one style, the same
  // 8px between, an action overhanging the title's row.
  const head = (
    <div className="flex flex-col gap-2">
      <div className={cn("flex items-center gap-2", titleRow)}>
        <h1 className={cn("m-0 min-w-0 flex-1 truncate", menuTitle)}>{t(open?.label ?? "messages.view.chat")}</h1>
        {action}
      </div>
      {open || sub ? <span className={menuSub}>{open ? t(open.sub) : sub}</span> : null}
    </div>
  );
  return (
    // data-messenger: the work area around it gives up its margins, in the board and in the shell (app/board-area.css).
    <div
      data-messenger
      className={cn(
        "grid h-[calc(100dvh-8.25rem)] max-md:h-[calc(100dvh-6rem-env(safe-area-inset-bottom))] min-h-[28rem] grid-cols-[minmax(0,1fr)] max-md:overflow-hidden max-md:bg-surface md:grid-cols-[310px_minmax(0,1fr)] md:h-[calc(100dvh-4.5rem)] md:gap-5 md:px-5 md:pb-5",
        // Each column a panel on the ground (docs/FRONTEND_MODERN.md): white, 24px corners.
        "md:[&>*]:overflow-hidden md:[&>*]:rounded-[var(--r-panel)] md:[&>*]:border md:[&>*]:border-line md:[&>*]:bg-surface",
        own && (folded ? "xl:grid-cols-[72px_310px_minmax(0,1fr)]" : "xl:grid-cols-[310px_310px_minmax(0,1fr)]"),
      )}
    >
      {/* Where the frame has no left menu (the person's board, an organisation's folded panel): one of its own from xl,
          310px as a left menu — «Харилцаа», its three pages, a screen's filters under them. */}
      {own ? (
        <aside className={cn("hidden min-h-0 flex-col overflow-y-auto pt-4 xl:flex", folded ? "items-center" : "px-4")}>
          {folded ? null : <MenuHead title={t("messages.view.title")} sub={t("board.note.messages")} bare />}
          <nav aria-label={t("messages.view.title")} className="mt-3 flex flex-col gap-2">
            {ROWS.map((r) => {
              const href = base + r.path;
              const on = (pathname ?? "") === href;
              return (
                <Link
                  key={r.path}
                  href={href}
                  aria-current={on ? "page" : undefined}
                  aria-label={folded ? t(r.label) : undefined}
                  title={folded ? t(r.label) : undefined}
                  className={cn(
                    // A row is a card, as the board's menu (portals/me/board/side-menu): the open one ringed in ink.
                    "flex items-center gap-3 rounded-[var(--r-card)] border bg-surface text-[length:var(--t-14)] font-bold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    "[&>svg]:box-content [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:rounded-[10px] [&>svg]:bg-muted [&>svg]:p-2.5",
                    folded ? "size-[60px] justify-center" : "min-h-[60px] px-3",
                    on ? "border-2 border-foreground" : "border-line hover:bg-muted/60",
                  )}
                >
                  {r.icon}
                  {folded ? null : t(r.label)}
                </Link>
              );
            })}
          </nav>
          {rail && !folded ? <div className="-mx-3">{rail}</div> : null}
          {/* The frame's foot for a left menu (the person's board: the fold, the platform's name), as its own menu has. */}
          {foot ? <div className="mt-auto self-stretch">{foot(menuOpen, toggle)}</div> : null}
        </aside>
      ) : null}
      <section aria-label={label} className={cn("relative min-h-0 min-w-0 flex-col md:flex", showDetail ? "hidden" : "flex")}>
        <div className="flex flex-col gap-3 px-4 pt-4 pb-2 lg:pt-3">
          {head}
          <label className="relative">
            <span className="sr-only">{placeholder ?? t("base.action.search")}</span>
            <Search className="pointer-events-none absolute top-3 left-4 size-[18px] text-subtle" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={placeholder ?? t("base.action.search")}
              className="h-11 w-full rounded-full border-0 bg-background-muted pr-4 pl-11 text-[15px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-2">
          {top}
          <div className="px-2">{list}</div>
        </div>
      </section>
      <section className={cn("min-h-0 min-w-0 flex-col", showDetail ? "flex" : "hidden md:flex")}>{detail}</section>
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
