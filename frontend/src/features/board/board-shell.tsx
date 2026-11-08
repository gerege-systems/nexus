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

import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";
import { AccountContext, BoardFrame, useAsks, type Account } from "./frame";

/** The shell hands Custom the person and signing out (frame.tsx, the account menu). */
export function BoardAccount({ user, onLogout, children }: { user: Account["user"]; onLogout: () => void; children: React.ReactNode }) {
  return <AccountContext.Provider value={{ user, onLogout }}>{children}</AccountContext.Provider>;
}
import { OrgFrame, type Section } from "./org";
import { OrgReportMenu } from "./overview";
import { WithMenu } from "./side-menu";

export type BoardMenu = { app_id?: string; label: string; path?: string; order: number };

function sectionOf(pathname: string): Section {
  if (pathname.startsWith("/signing")) return "signing";
  if (pathname.startsWith("/settings/access")) return "people";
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
    <div className="grid items-start gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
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

export function BoardShell({ pathname, menus, children }: { pathname: string; menus: BoardMenu[]; children: React.ReactNode }) {
  const { me } = useAccess();
  const { t } = useI18n();
  const asks = useAsks();
  // The person's own screens, framed on the side the session really stands on: never a switch.
  const home = !me || isHome({ kind: me.workspace_kind });
  if (pathname.startsWith("/account"))
    return (
      <BoardFrame
        side={home ? "me" : "org"}
        me={me?.name || ""}
        waiting={asks?.length ?? 0}
        waitingHere={(asks ?? []).filter((n) => n.sender === me?.tenant_name).length}
        services={pathname.startsWith("/account/library") || pathname.startsWith("/account/requests")}
      >
        <WithSide label={t("board.person")} pathname={pathname} menus={menus}>
          {children}
        </WithSide>
      </BoardFrame>
    );
  return (
    <OrgFrame current={sectionOf(pathname)}>
      {() =>
        // The apps' reports keep the «Тайлан» menu the overview has.
        pathname.startsWith("/reports") ? (
          <WithMenu menu={<OrgReportMenu current="reports" />}>{children}</WithMenu>
        ) : (
          <WithSide label={t("board.org")} pathname={pathname} menus={menus}>
            {children}
          </WithSide>
        )
      }
    </OrgFrame>
  );
}
