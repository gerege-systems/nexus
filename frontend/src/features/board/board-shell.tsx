"use client";

/**
 * Every screen in the board's frame while the console's platform.dashboard is "board"
 * (shell/layout.tsx hands them here instead of drawing the workspace shell): the person's own
 * screens (/account/…) on «Би», the organisation's on «Байгууллага» under its section, and an
 * app's screens with the app's own menu as one more row.
 */

import React from "react";
import Link from "next/link";
import { Handshake } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { TABS as MESSAGES_TABS, MessagesTabsBeside, useUnread } from "@/shared/messages-shell";
import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";
import { AccountContext, BoardFrame, PARTNERS, PARTNERS_READ, useAsks, type Account } from "./frame";
import { SideMenu, WithMenu } from "./side-menu";

/** The shell hands Custom the person and signing out (frame.tsx, the account menu). */
export function BoardAccount({ user, onLogout, children }: { user: Account["user"]; onLogout: () => void; children: React.ReactNode }) {
  return <AccountContext.Provider value={{ user, onLogout }}>{children}</AccountContext.Provider>;
}
import { OrgFrame, type Section } from "./org";

export type BoardMenu = { app_id?: string; label: string; path?: string; order: number };

function sectionOf(pathname: string): Section {
  if (pathname.startsWith("/settings/access") || pathname.startsWith("/settings/members")) return "people";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/settings") || pathname.startsWith("/organisation")) return "manage";
  return null;
}

/** The open app's screens (its menu rows with a page), as the shell's panel lists them. */
function appRows(pathname: string, menus: BoardMenu[]) {
  const open = menus.find((m) => m.app_id && m.path && pathname.startsWith(m.path));
  const rows = open ? menus.filter((m) => m.app_id === open.app_id && m.path).sort((a, b) => a.order - b.order) : [];
  // The longest path that holds the address is the screen that is open.
  const here = rows.filter((m) => pathname.startsWith(m.path!)).sort((a, b) => b.path!.length - a.path!.length)[0];
  return { rows, here };
}

/**
 * A core screen in the board: its app's screens as a menu on the left, the screen on the right
 * (the layout of contract.mn's settings). One screen alone needs no menu.
 */
function WithSide({
  label,
  pathname,
  menus,
  children,
}: {
  label: string;
  pathname: string;
  menus: BoardMenu[];
  children: React.ReactNode;
}) {
  const { rows, here } = appRows(pathname, menus);
  if (rows.length < 2) return <>{children}</>;
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[240px_minmax(0,1fr)]">
      <nav aria-label={label} className="flex flex-col gap-1 lg:sticky lg:top-6">
        <span className="px-3 pb-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase">{label}</span>
        {rows.map((m) => (
          <Link
            key={m.path}
            href={m.path!}
            aria-current={m === here ? "page" : undefined}
            className={cn(
              "flex h-[52px] items-center rounded-[10px] px-3 text-[14.5px]",
              m === here
                ? "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] font-bold text-foreground"
                : "font-semibold text-foreground/80 hover:bg-surface-hover",
            )}
          >
            {m.label}
          </Link>
        ))}
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/**
 * «Түншлэл», as contract.mn has it: the partners and the conversations with them in one section of the bar,
 * one side menu (./side-menu) — the partners first, then «Харилцаа»'s tabs.
 */
function PartnersMenu({ home, pathname, children }: { home: boolean; pathname: string; children: React.ReactNode }) {
  const { t } = useI18n();
  const { can } = useAccess();
  const unread = useUnread();
  const items = [
    ...(home || can(PARTNERS_READ)
      ? [{ key: PARTNERS, href: PARTNERS, icon: <Handshake aria-hidden />, label: t("partners.view.title"), count: 0 }]
      : []),
    ...MESSAGES_TABS.filter((tab) => home || !tab.home).map((tab) => ({
      key: tab.href,
      href: tab.href,
      icon: <tab.icon aria-hidden />,
      label: t(tab.label),
      count: tab.href === "/account/messages" ? unread : 0,
    })),
  ];
  return (
    <MessagesTabsBeside.Provider value>
      <WithMenu menu={<SideMenu label={t("partners.view.title")} items={items} current={pathname} />}>{children}</WithMenu>
    </MessagesTabsBeside.Provider>
  );
}

export function BoardShell({ pathname, menus, children }: { pathname: string; menus: BoardMenu[]; children: React.ReactNode }) {
  const { me } = useAccess();
  const { t } = useI18n();
  const asks = useAsks();
  // The person's own screens, framed on the side the session really stands on: never a switch.
  const home = !me || isHome({ kind: me.workspace_kind });
  // «Түншлэл» is a section of the bar: the partners and «Харилцаа»'s tabs are its side menu, not the person's.
  const messages = [PARTNERS, "/account/messages"].some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (pathname.startsWith("/account"))
    return (
      <BoardFrame
        side={home ? "me" : "org"}
        me={me?.name || ""}
        waiting={asks?.length ?? 0}
        waitingHere={(asks ?? []).filter((n) => n.sender === me?.tenant_name).length}
        messages={messages}
      >
        {messages ? (
          <PartnersMenu home={home} pathname={pathname}>
            {children}
          </PartnersMenu>
        ) : (
          <WithSide label={t("board.person")} pathname={pathname} menus={menus}>
            {children}
          </WithSide>
        )}
      </BoardFrame>
    );
  return (
    <OrgFrame current={sectionOf(pathname)}>
      {() => (
        <WithSide label={t("board.org")} pathname={pathname} menus={menus}>
          {children}
        </WithSide>
      )}
    </OrgFrame>
  );
}
