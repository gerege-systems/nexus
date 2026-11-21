"use client";

/**
 * The person's portal: every screen a person opens at home, in the board's frame (shell/layout.tsx
 * hands them here instead of drawing the workspace shell). The bar's four sections lead to the person's own
 * screens (/me/…); beside a screen, the rest of its menu group («Миний тохиргоо») or its app's screens. An
 * organisation's screens are the workspace shell's, never this frame's.
 */

import React from "react";
import Link from "next/link";
import { cn } from "@gerege-systems/ui";

import { useAccess } from "@/shell/access";
import { DashMenu } from "./dash-menu";
import { AccountContext, BoardFrame, useAsks, type Account } from "./frame";
import { WithMenu } from "./side-menu";

/**
 * The paths a distribution draws in a frame of its own (its /home, /<handle>): the shell steps aside for them
 * (docs/DISTRIBUTION.md). The core's own person screens are all /me/…, in BoardShell.
 */
export function ownsPath(_pathname: string): boolean {
  return false;
}

/** The shell hands Custom the person and signing out (frame.tsx, the account menu). */
export function BoardAccount({ user, onLogout, children }: { user: Account["user"]; onLogout: () => void; children: React.ReactNode }) {
  return <AccountContext.Provider value={{ user, onLogout }}>{children}</AccountContext.Provider>;
}

export type BoardMenu = {
  id?: string;
  parent_id?: string;
  app_id?: string;
  app_name?: string;
  label: string;
  path?: string;
  order: number;
};

/** The bar's own sections (frame.tsx): a menu row that leads to one is not said again beside the screen. */
const SECTIONS = ["/me/dashboard", "/me/messages", "/me/services"];
/** The platform's own rows: grouped as the menu groups them («Миний тохиргоо»), not all under one app. */
const PLATFORM = "nexus.platform";

const holds = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`) || pathname.startsWith(`${path}?`);

/**
 * The screens beside the open one: its group's (the person's settings), or its app's. The longest path that
 * holds the address is the screen that is open.
 */
function sideRows(pathname: string, menus: BoardMenu[]) {
  const rows = menus.filter((m) => m.path && !SECTIONS.includes(m.path));
  const here = rows.filter((m) => holds(pathname, m.path!)).sort((a, b) => b.path!.length - a.path!.length)[0];
  if (!here) return { rows: [], here, label: "" };
  const own = here.app_id === PLATFORM ? (m: BoardMenu) => m.parent_id === here.parent_id : (m: BoardMenu) => m.app_id === here.app_id;
  const group = here.app_id === PLATFORM ? menus.find((m) => m.id && m.id === here.parent_id)?.label : here.app_name;
  return { rows: rows.filter(own).sort((a, b) => a.order - b.order), here, label: group || "" };
}

/**
 * A screen in the board: the screens beside it as a menu on the left, the screen on the right (the layout of
 * contract.mn's settings). One screen alone needs no menu.
 */
function WithSide({ pathname, menus, children }: { pathname: string; menus: BoardMenu[]; children: React.ReactNode }) {
  const { rows, here, label } = sideRows(pathname, menus);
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
export const PERSON_HOME = "/me/dashboard";

export function BoardShell({ pathname, menus, children }: { pathname: string; menus: BoardMenu[]; children: React.ReactNode }) {
  const { me } = useAccess();
  const asks = useAsks();
  // «Харилцагчид» is a section of the bar, the messenger the whole width: its partners and requests are its own filters.
  const messages = pathname === "/me/messages" || pathname.startsWith("/me/messages/");
  // «Самбар»: the overview and the report, the bar's section with its own two-row menu.
  const dash = pathname === PERSON_HOME ? "home" : pathname === "/me/report" ? "report" : null;
  return (
    <BoardFrame side="me" me={me?.name || ""} waiting={asks?.length ?? 0} messages={messages} wide={dash === "home"}>
      {messages ? (
        children
      ) : dash ? (
        // The wide frame leaves the home's cards the room the workspace shell gave them.
        <WithMenu menu={<DashMenu current={dash} />}>{children}</WithMenu>
      ) : (
        <WithSide pathname={pathname} menus={menus}>
          {children}
        </WithSide>
      )}
    </BoardFrame>
  );
}
