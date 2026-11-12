"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The phone bar's account menu, at its right end, laid out as a distribution's (contract.mn): who is
// signed in, the workspace as a card that changes it (the frame's sheet), notifications with the unread
// count, settings, the language and the colour mode as segments, and signing out last. The unread count
// is the bell's: a dot on the face and a number on the notifications row.

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, LogOut, Settings } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, cn } from "@gerege-systems/ui";

import { LOCALES, useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { useOptionalTheme } from "@/shell/theme";
import { initialsOf, MODES } from "@/shell/user-menu";

export const NOTIFICATIONS_HREF = "/account/messages/notifications";
const rowClass = "h-11 gap-3 rounded-xl px-2.5 text-sm font-semibold text-foreground [&_svg]:size-[17px] [&_svg]:text-subtle";

export function PhoneAccountMenu({
  user,
  workspace,
  settings,
  onSwitchWorkspace,
  onLogout,
}: {
  user: { name?: string; email?: string };
  /** The workspace the person is in, and their role in it. */
  workspace: { name: string; role: string };
  /** The workspace's settings: a person's own, or the organisation's. */
  settings: string;
  /** Opens the frame's workspace sheet (shell/phone-frame). */
  onSwitchWorkspace?: () => void;
  onLogout: () => void;
}) {
  const { t, locale, setLocale } = useI18n();
  const theme = useOptionalTheme();
  // A pick keeps the menu open: the language and the mode are often set one after the other.
  const keepOpen = (event: Event) => event.preventDefault();
  const segment = (on: boolean) =>
    cn(
      "h-9 min-w-0 flex-1 basis-0 justify-center gap-1 overflow-hidden rounded-full! px-1 text-[13px] [&_svg]:size-3.5 [&_svg]:shrink-0",
      on ? "bg-accent-soft font-bold text-accent-subtle-foreground data-[highlighted]:bg-accent-soft" : "font-semibold text-subtle",
    );
  const label = "px-1 text-[11px] font-extrabold tracking-[0.08em] text-subtle uppercase";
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
  const rows = [{ href: settings, label: t("web.menu.settings"), icon: <Settings aria-hidden />, count: 0 }];

  return (
    <>
      {/* The bell, a button of its own beside the face (as contract.mn's bar): the unread count is its. */}
      <Link
        href={NOTIFICATIONS_HREF}
        aria-label={unread ? t("web.notifications.unread", { count: unread }) : t("web.notifications.title")}
        className="relative grid place-items-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell aria-hidden />
        {unread ? (
          <span
            aria-hidden
            className="tone-red absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--tone-ink)] px-1 text-[11px] font-bold text-on-accent"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </Link>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={name}
            className="relative grid place-items-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="text-[15px] font-extrabold">{initialsOf(name)}</span>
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
          <div className="flex flex-col gap-1.5 px-2 pt-1.5 pb-2">
            <span className={label}>{t("web.label.workspace")}</span>
            <DropdownMenuItem
              onSelect={() => onSwitchWorkspace?.()}
              aria-label={`${workspace.name} — ${t("web.phone.switch_workspace")}`}
              className="h-[56px] gap-2.5 rounded-[14px]! border border-accent/30 bg-accent-soft p-[6px] pe-3 data-[highlighted]:border-accent"
            >
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-surface text-xs font-extrabold text-accent"
              >
                {initialsOf(workspace.name)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="truncate text-sm leading-[1.2] text-foreground">{workspace.name}</b>
                <span className="self-start rounded-[5px] bg-surface px-1.5 py-px text-[11px] font-bold text-accent-subtle-foreground">
                  {workspace.role}
                </span>
              </span>
              {onSwitchWorkspace ? <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" /> : null}
            </DropdownMenuItem>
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
          <DropdownMenuSeparator className="mx-1" />
          <div className="flex flex-col gap-1.5 px-2 py-1.5">
            <span className={label}>{t("base.field.language")}</span>
            <div className="flex min-w-0 gap-1 rounded-full border border-line bg-surface p-1">
              {LOCALES.map((option) => (
                <DropdownMenuItem
                  key={option.code}
                  role="menuitemradio"
                  aria-checked={locale === option.code}
                  onSelect={(event) => {
                    keepOpen(event);
                    setLocale(option.code as typeof locale);
                    // The account keeps it too, for e-mails and notifications.
                    void api.updatePreferences({ locale: option.code }).catch(() => undefined);
                  }}
                  className={segment(locale === option.code)}
                >
                  <span className="truncate">{option.label}</span>
                </DropdownMenuItem>
              ))}
            </div>
          </div>
          {theme ? (
            <div className="flex flex-col gap-1.5 px-2 pt-1 pb-2">
              <span className={label}>{t("web.field.theme")}</span>
              <div className="flex min-w-0 gap-1 rounded-full border border-line bg-surface p-1">
                {MODES.map(({ value, icon: Icon, labelKey }) => (
                  <DropdownMenuItem
                    key={value}
                    role="menuitemradio"
                    aria-checked={theme.mode === value}
                    onSelect={(event) => {
                      keepOpen(event);
                      theme.updateTheme({ mode: value });
                    }}
                    className={segment(theme.mode === value)}
                  >
                    <Icon aria-hidden />
                    <span className="truncate">{t(labelKey)}</span>
                  </DropdownMenuItem>
                ))}
              </div>
            </div>
          ) : null}
          <DropdownMenuSeparator className="mx-1" />
          {/* Signing out, drawn as the workspace card above (an icon tile, the word, the address), in the colour of leaving. */}
          <DropdownMenuItem
            onSelect={onLogout}
            aria-label={t("web.action.logout")}
            className="tone-red mx-2 mt-1 mb-1 h-[56px] gap-2.5 rounded-[14px]! border border-[var(--tone-line)] bg-[var(--tone-soft)] p-[6px] pe-3 text-[var(--tone-ink)] data-[highlighted]:bg-[var(--tone-line)] data-[highlighted]:text-[var(--tone-ink)]"
          >
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-surface [&_svg]:size-[18px]">
              <LogOut />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <b className="truncate text-sm leading-[1.2]">{t("web.action.logout")}</b>
              {user.email ? <span className="truncate text-[11px] font-medium opacity-80">{user.email}</span> : null}
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 opacity-70" />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
