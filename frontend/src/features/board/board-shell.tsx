"use client";

/**
 * Every screen in the board's frame while the console's platform.dashboard is "board"
 * (shell/layout.tsx hands them here instead of drawing the workspace shell): the person's own
 * screens (/account/…) on «Би», the organisation's on «Байгууллага» under its section, and an
 * app's screens with the app's own menu as one more row.
 */

import React from "react";
import Link from "next/link";
import { cn } from "@gerege-systems/ui";

import { useAccess } from "@/shell/access";
import { AccountContext, BoardFrame, useAsks, type Account } from "./frame";

/** The shell hands Custom the person and signing out (frame.tsx, the account menu). */
export function BoardAccount({ user, onLogout, children }: { user: Account["user"]; onLogout: () => void; children: React.ReactNode }) {
  return <AccountContext.Provider value={{ user, onLogout }}>{children}</AccountContext.Provider>;
}
import { OrgFrame, type Section } from "./org";

export type BoardMenu = { app_id?: string; label: string; path?: string; order: number };

function sectionOf(pathname: string): Section {
  if (pathname.startsWith("/apps/documents")) return "documents";
  if (pathname.startsWith("/settings/access")) return "people";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/settings") || pathname.startsWith("/organisation")) return "manage";
  return null;
}

/** The open app's screens (its menu rows with a page), as the shell's panel lists them. */
function AppRow({ pathname, menus }: { pathname: string; menus: BoardMenu[] }) {
  const open = menus.find((m) => m.app_id && m.path && pathname.startsWith(m.path));
  const rows = open ? menus.filter((m) => m.app_id === open.app_id && m.path).sort((a, b) => a.order - b.order) : [];
  if (rows.length < 2) return null;
  // The longest path that holds the address is the screen that is open.
  const here = rows.filter((m) => pathname.startsWith(m.path!)).sort((a, b) => b.path!.length - a.path!.length)[0];
  return (
    <nav className="flex h-11 items-stretch gap-6 overflow-x-auto border-b border-line bg-background px-4 sm:px-8">
      {rows.map((m) => (
        <Link
          key={m.path}
          href={m.path!}
          aria-current={m === here ? "page" : undefined}
          className={cn(
            "flex items-center text-[13px] whitespace-nowrap",
            m === here ? "font-bold text-foreground" : "text-subtle hover:text-foreground",
          )}
        >
          {m.label}
        </Link>
      ))}
    </nav>
  );
}

export function BoardShell({ pathname, menus, children }: { pathname: string; menus: BoardMenu[]; children: React.ReactNode }) {
  const { me } = useAccess();
  const asks = useAsks();
  if (pathname.startsWith("/account"))
    return (
      <BoardFrame side="me" me={me?.name || ""} waiting={asks?.length ?? 0} wide below={<AppRow pathname={pathname} menus={menus} />}>
        {children}
      </BoardFrame>
    );
  return (
    // An app's own screens get its menu; the organisation's settings and reports keep their own tabs.
    <OrgFrame
      current={sectionOf(pathname)}
      wide
      below={pathname.startsWith("/apps/") ? <AppRow pathname={pathname} menus={menus} /> : null}
    >
      {() => children}
    </OrgFrame>
  );
}
