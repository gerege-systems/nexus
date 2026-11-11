"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The phone bar's account menu, at its right end: who is signed in,
// notifications with the unread count, settings, changing the workspace (the
// frame's sheet) and signing out — nothing else. The unread count is the bell's: a dot on the face and
// a number on the notifications row.

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, Bell, Settings } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, cn } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { LOGOUT_CARD, LogoutCardBody } from "@/shell/logout-card";
import { initialsOf } from "@/shell/user-menu";

export const NOTIFICATIONS_HREF = "/account/messages/notifications";
const rowClass = "h-11 gap-3 rounded-xl px-2.5 text-sm font-semibold text-foreground [&_svg]:size-[17px] [&_svg]:text-subtle";

export function PhoneAccountMenu({
  user,
  settings,
  onSwitchWorkspace,
  onLogout,
}: {
  user: { name?: string; email?: string };
  /** The workspace's settings: a person's own, or the organisation's. */
  settings: string;
  /** Opens the frame's workspace sheet (shell/phone-frame). */
  onSwitchWorkspace?: () => void;
  onLogout: () => void;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  // Asked again on every page, as the bell did: reading a notification elsewhere lowers it.
  useEffect(() => {
    let live = true;
    api
      .getMyUnreadCount()
      .then((answer) => live && setUnread(answer?.unread ?? 0))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pathname]);
  const name = user.name || user.email || "";
  const rows = [
    { href: NOTIFICATIONS_HREF, label: t("web.notifications.title"), icon: <Bell aria-hidden />, count: unread },
    { href: settings, label: t("web.menu.settings"), icon: <Settings aria-hidden />, count: 0 },
  ];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={unread ? `${name} — ${t("web.notifications.unread", { count: unread })}` : name}
          className="relative grid place-items-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="text-[15px] font-extrabold text-accent-subtle-foreground">{initialsOf(name)}</span>
          {unread ? (
            <span
              aria-hidden
              className="tone-red absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--tone-ink)] px-1 text-[11px] font-bold text-on-accent"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-72 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto rounded-[18px] border-line-strong p-2 shadow-[0_24px_56px_rgba(15,23,42,0.22)]"
      >
        <div className="flex items-center gap-3 px-2 pt-2 pb-2.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-extrabold text-accent">
            {initialsOf(name)}
          </span>
          <span className="flex min-w-0 flex-col">
            <b className="truncate text-[15px] text-foreground">{user.name || user.email}</b>
            {user.name && user.email ? <span className="truncate text-xs text-subtle">{user.email}</span> : null}
          </span>
        </div>
        <DropdownMenuSeparator className="mx-1" />
        {rows.map((row) => (
          <DropdownMenuItem key={row.href} asChild className={rowClass}>
            <Link href={row.href}>
              {row.icon}
              <span className="min-w-0 flex-1 truncate">{row.label}</span>
              {row.count ? (
                <span className="grid h-[22px] min-w-[22px] place-items-center rounded-full bg-accent-soft px-[7px] font-mono text-[11px] font-bold text-accent-subtle-foreground">
                  {row.count > 99 ? "99+" : row.count}
                </span>
              ) : null}
            </Link>
          </DropdownMenuItem>
        ))}
        {onSwitchWorkspace ? (
          <DropdownMenuItem onSelect={onSwitchWorkspace} className={rowClass}>
            <ArrowLeftRight aria-hidden />
            <span className="min-w-0 flex-1 truncate">{t("web.phone.switch_workspace")}</span>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator className="mx-1" />
        <DropdownMenuItem onSelect={onLogout} aria-label={t("web.action.logout")} className={cn(LOGOUT_CARD, "mt-1.5")}>
          {/* The address is in the head already. */}
          <LogoutCardBody />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
