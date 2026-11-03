"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useRef, useState } from "react";
import { api } from "@/shell/api";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  CircleHelp,
  FileText,
  Files,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  MessageCircle,
  Settings,
  Sparkles,
  SquarePen,
} from "lucide-react";
import { cn, Sheet, SheetContent, SheetTitle } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import NotificationBell from "@/shell/notification-bell";
import UserMenu from "@/shell/user-menu";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";
import { WorkTaskList } from "@/shell/work-tasks";
import { WorkSettings } from "@/shell/work-settings";

const HOME = "/work";

/**
 * The frame of «Work» (/work, src/features/work), a dashboard of its own beside
 * the workspace's dashboard: a light sidebar — «Шинэ ажил», the person's apps, what asks for them,
 * what the assistants sent, their organisations — with the person at its foot,
 * and a quiet bar over the page; under the rows, the person's tasks
 * (shell/work-tasks.tsx). Its own screens — skills, scheduled tasks, pages,
 * channels, API keys, usage — sit under /work; settings open as a window.
 */
export function WorkShell({
  user,
  onLogout,
  search,
  top,
  children,
}: {
  user: { name?: string; email?: string; tenant_id?: string } | null;
  onLogout: () => void;
  /** The shell's search box. */
  search: React.ReactNode;
  /** Banners above the frame: the skip link, a return bar, notices. */
  top: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  // How many apps the person holds, for the «Холболт» row; a failure reads as none.
  const [apps, setApps] = useState(0);
  useEffect(() => {
    void api
      .listPersonApps()
      .then((list) => setApps(Array.isArray(list) ? list.filter((app) => app.installed && app.enabled).length : 0))
      .catch(() => {});
  }, []);
  const trigger = useRef<HTMLButtonElement>(null);
  const { tenants, switchTo } = useTenants(true);
  // Not the home itself, which this frame is: the list does not always say a home's kind.
  const organisations = (tenants || []).filter((tenant) => tenant.id !== user?.tenant_id && !isHome({ kind: tenant.kind }));

  const row = (active: boolean) =>
    cn(
      "flex min-h-[38px] w-full items-center gap-2.5 rounded-[8px] px-2.5 text-start text-sm text-foreground no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted",
      active ? "bg-surface font-semibold shadow-[0_1px_2px_rgba(15,26,74,0.08)]" : "hover:bg-accent-soft",
    );
  const link = (href: string, icon: React.ReactNode, label: string, extra?: React.ReactNode, close?: () => void) => {
    // «Шинэ ажил» is /work itself; a kept task (/work/t/…) is its own row below.
    const active = pathname === href || (href !== HOME && pathname.startsWith(href + "/"));
    return (
      <Link href={href} onClick={close} aria-current={active ? "page" : undefined} className={row(active)}>
        {icon}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {extra}
      </Link>
    );
  };

  const sidebar = (close?: () => void) => (
    <div className="flex min-h-full flex-col gap-0.5 px-3 pt-3.5 pb-3">
      <div className="px-1 pb-2">{search}</div>
      <Link
        href={HOME}
        onClick={close}
        className="flex items-center gap-2.5 px-2 pt-1 pb-3.5 text-lg font-bold tracking-[-0.01em] text-foreground no-underline"
      >
        <span aria-hidden className="grid size-7 place-items-center rounded-[8px] bg-accent text-[13px] font-bold text-on-accent">
          N
        </span>
        {t("home.work.brand")}
      </Link>
      <nav aria-label={t("web.label.app_menu")} className="flex flex-col gap-px">
        {link(HOME, <SquarePen aria-hidden />, t("home.work.new"), undefined, close)}
        {link("/account/dashboard", <LayoutDashboard aria-hidden />, t("home.work.dashboard"), undefined, close)}
        <span className={cn(row(false), "pointer-events-none")}>
          <LayoutGrid aria-hidden />
          {t("home.work.extensions")}
        </span>
        <div className="ms-[18px] flex flex-col gap-px border-s border-line ps-2.5">
          {link("/apps", null, t("home.work.connections"), <span className="text-xs text-subtle">{apps}</span>, close)}
        </div>
        {link("/work/skills", <Sparkles aria-hidden />, t("work.nav.skills"), undefined, close)}
        {link("/work/scheduled", <CalendarClock aria-hidden />, t("work.nav.scheduled"), undefined, close)}
        {link("/account/requests", <Inbox aria-hidden />, t("home.work.requests"), undefined, close)}
        {link("/work/pages", <FileText aria-hidden />, t("work.nav.pages"), undefined, close)}
        {link("/account/received", <Files aria-hidden />, t("home.work.results"), undefined, close)}
        {link("/work/channels", <MessageCircle aria-hidden />, t("work.nav.channels"), undefined, close)}
      </nav>
      <WorkTaskList onNavigate={close} />
      {organisations.length > 0 && (
        <>
          <h3 className="m-0 mt-4 border-t border-line px-2.5 pt-3.5 pb-1.5 text-[13px] font-semibold text-muted">
            {t("home.work.pinned")}
          </h3>
          {organisations.map((tenant) => (
            <button key={tenant.id} type="button" onClick={() => void switchTo(tenant.id)} className={row(false)}>
              <span
                aria-hidden
                className="grid size-5 shrink-0 place-items-center rounded-[6px] bg-accent-soft text-[10px] font-bold text-accent"
              >
                {(tenant.name || "?").charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1 truncate">{tenant.name}</span>
            </button>
          ))}
        </>
      )}
      <div className="mt-auto flex flex-col gap-px pt-3">
        {link("/work/usage", <BarChart3 aria-hidden />, t("work.nav.usage"), undefined, close)}
        {link("/work/api-keys", <KeyRound aria-hidden />, t("work.nav.api_keys"), undefined, close)}
        <button
          type="button"
          onClick={() => {
            close?.();
            setSettings(true);
          }}
          className={row(false)}
        >
          <Settings aria-hidden />
          <span className="min-w-0 flex-1 truncate">{t("work.nav.settings")}</span>
        </button>
        <UserMenu user={user} onLogout={onLogout} variant="foot" />
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface text-foreground">
      {top}
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label={t("web.label.app_menu")}
          className="hidden w-[280px] shrink-0 overflow-y-auto border-e border-line bg-background-muted lg:block"
        >
          {sidebar()}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex shrink-0 items-center justify-end gap-1 px-4 py-2.5">
            <button
              ref={trigger}
              type="button"
              aria-label={t("web.action.toggle_menu")}
              aria-expanded={open}
              onClick={() => setOpen(true)}
              className="me-auto grid size-9 place-items-center rounded-[8px] text-muted hover:bg-accent-soft lg:hidden"
            >
              <Menu aria-hidden className="size-4" />
            </button>
            <a
              href="https://docs.nexus.gerege.net"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[34px] items-center gap-2 rounded-[10px] px-3 text-[13px] text-muted no-underline hover:bg-background-muted"
            >
              <CircleHelp aria-hidden className="size-4" />
              {t("home.work.help")}
            </a>
            <NotificationBell variant="v2" />
          </header>
          <main id="main" data-work-area tabIndex={-1} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-4 pb-14 sm:px-8">
            {children}
          </main>
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          showClose={false}
          aria-describedby={undefined}
          returnFocusTo={trigger}
          className="w-[288px] overflow-y-auto bg-background-muted p-0"
        >
          <SheetTitle className="sr-only">{t("web.label.app_menu")}</SheetTitle>
          {sidebar(() => setOpen(false))}
        </SheetContent>
      </Sheet>
      {settings && <WorkSettings open onOpenChange={setSettings} />}
    </div>
  );
}
