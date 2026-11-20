"use client";

/**
 * The person's portal: every screen a person opens at home, in the board's frame (shell/layout.tsx
 * hands them here instead of drawing the workspace shell). The person's own screens (/account/…)
 * stand under «Би», an app's screens with the app's own menu beside them. An organisation's screens
 * are the workspace shell's, never this frame's.
 */

import React from "react";
import Link from "next/link";
import { cn } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { DashMenu } from "./dash-menu";
import { AccountContext, BoardFrame, useAsks, type Account } from "./frame";
import { WithMenu } from "./side-menu";

/** The paths the board draws in a frame of its own (/board and under it): the shell steps aside for them. */
export function ownsPath(pathname: string): boolean {
  return /^\/board(\/|$)/.test(pathname);
}

/** The shell hands Custom the person and signing out (frame.tsx, the account menu). */
export function BoardAccount({ user, onLogout, children }: { user: Account["user"]; onLogout: () => void; children: React.ReactNode }) {
  return <AccountContext.Provider value={{ user, onLogout }}>{children}</AccountContext.Provider>;
}

export type BoardMenu = { app_id?: string; app_name?: string; label: string; path?: string; order: number };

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

/** The person's home, where signing in lands. */
export const PERSON_HOME = "/account/dashboard";

export function BoardShell({ pathname, menus, children }: { pathname: string; menus: BoardMenu[]; children: React.ReactNode }) {
  const { me } = useAccess();
  const { t } = useI18n();
  const asks = useAsks();
  // «Харилцагчид» is a section of the bar, the messenger the whole width: its partners and requests are its own filters.
  const messages = pathname === "/account/messages" || pathname.startsWith("/account/messages/");
  const home = pathname === PERSON_HOME;
  // An app's screens under the app's own name; the person's own under «Би».
  const app = pathname.startsWith("/account") ? undefined : appRows(pathname, menus).rows[0]?.app_name;
  return (
    <BoardFrame side="me" me={me?.name || ""} waiting={asks?.length ?? 0} messages={messages} wide={home}>
      {messages ? (
        children
      ) : home ? (
        // The home beside the way to the person's report, as the board's own screens stand; the wide frame
        // leaves its cards the room the workspace shell gave them.
        <WithMenu menu={<DashMenu side="me" current="home" />}>{children}</WithMenu>
      ) : (
        <WithSide label={app || t("board.person")} pathname={pathname} menus={menus}>
          {children}
        </WithSide>
      )}
    </BoardFrame>
  );
}
