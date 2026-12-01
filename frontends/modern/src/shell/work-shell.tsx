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
import { PanelLeft, CalendarClock, File, Inbox, LayoutDashboard, LayoutGrid, Menu, MessageCircle, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useI18n } from "@/shared/i18n";
import { getShell } from "@/shell/shell";
import { asksSomething } from "@/shared/notification-asks";
import { WorkUserMenu } from "@/shell/work-user-menu";
import { WorkTaskList } from "@/shell/work-tasks";
import { WorkSettings } from "@/shell/work-settings";
import { FoundOrganisationDialog } from "@/portals/me/profile/organisations-section";
import { useMessengerApp } from "@/shell/messenger-app";

const HOME = "/work";
const WIDTH = { min: 220, start: 280, max: 420 };
const WIDTH_KEY = "gerege_work_sidebar_width";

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
  top,
  children,
}: {
  user: { name?: string; email?: string; tenant_id?: string } | null;
  onLogout: () => void;
  /** Banners above the frame: the skip link, a return bar, notices. */
  top: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const messengerApp = useMessengerApp();
  const [open, setOpen] = useState(false);
  // ?found=1 opens «register an organisation» (e-ID's representations): where a
  // native app's sign-in sends a person who pressed «Байгууллага» in its widget.
  const [founding, setFounding] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("found") !== "1") return;
    url.searchParams.delete("found");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    setFounding(true);
  }, []);
  // In the macOS app the window has no title bar: its traffic lights sit on
  // the sidebar's top, the strip there is the window's handle (the app draws a
  // drag area over it from 140px on), and a button beside the lights folds the
  // sidebar away. Read after mount, so the server's markup and the first paint agree.
  // In an app (desktop, phone, tablet; not the kiosk) the window is Work and nothing else.
  const [inApp, setInApp] = useState(false);
  const [folded, setFolded] = useState(false);
  // How wide the sidebar is, as the person last dragged it.
  const [width, setWidth] = useState<number>(WIDTH.start);
  useEffect(() => {
    const saved = Number(localStorage.getItem(WIDTH_KEY));
    if (saved >= WIDTH.min && saved <= WIDTH.max) setWidth(saved);
  }, []);
  const resize = (next: number) => {
    const clamped = Math.min(WIDTH.max, Math.max(WIDTH.min, Math.round(next)));
    setWidth(clamped);
    localStorage.setItem(WIDTH_KEY, String(clamped));
  };
  const startResize = (event: React.PointerEvent) => {
    event.preventDefault();
    const from = event.clientX - width;
    const move = (e: PointerEvent) => resize(e.clientX - from);
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      document.body.style.cursor = "";
    };
    document.body.style.cursor = "col-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };
  // macOS hides the title bar, so the traffic lights sit over the sidebar and
  // need the strip; Windows keeps its own caption bar and needs none.
  const [titleless, setTitleless] = useState(false);
  useEffect(() => {
    const shell = getShell();
    setInApp(!!shell && shell.formFactor !== "kiosk");
    setTitleless(shell?.platform === "macos");
  }, []);
  const [settings, setSettings] = useState(false);
  // ⌘, (Ctrl+, elsewhere) opens the settings, as in a desktop app.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "," && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSettings(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // How many apps the person holds, for the «Холболт» row; a failure reads as none.
  // What asks something of the person and is not yet opened, for «Ирсэн хүсэлт».
  const [asks, setAsks] = useState(0);
  useEffect(() => {
    void api
      .getMyNotifications()
      .then((page) => setAsks(page.items.filter((item) => asksSomething(item) && !item.read_at).length))
      .catch(() => setAsks(0));
  }, [pathname]);
  // How many services the person connected, for the «Холболт» row; a failure reads as none.
  const [connectors, setConnectors] = useState(0);
  useEffect(() => {
    void api
      .workConnectors()
      .then((r) => setConnectors(r.items.filter((c) => c.installed).length))
      .catch(() => {});
  }, [pathname]);
  const trigger = useRef<HTMLButtonElement>(null);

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
      <nav aria-label={t("web.label.app_menu")} className="flex flex-col gap-px">
        {link(HOME, <Plus aria-hidden />, t("home.work.new"), undefined, close)}
        <span className={cn(row(false), "pointer-events-none")}>
          <LayoutGrid aria-hidden />
          {t("home.work.extensions")}
        </span>
        <div className="ms-[18px] flex flex-col gap-px border-s border-line ps-2.5">
          {link("/work/skills", null, t("work.nav.skills"), undefined, close)}
          {link("/work/connectors", null, t("home.work.connections"), <span className="text-xs text-subtle">{connectors}</span>, close)}
        </div>
        {link("/work/scheduled", <CalendarClock aria-hidden />, t("work.nav.scheduled"), undefined, close)}
        {link(
          "/work/inbox",
          <Inbox aria-hidden />,
          t("work.inbox.title"),
          asks > 0 ? <span className="rounded-full bg-warning-soft px-2 text-xs font-semibold text-warning">{asks}</span> : undefined,
          close,
        )}
        {link("/work/channels", <MessageCircle aria-hidden />, t("work.nav.channels"), undefined, close)}
        {link("/work/results", <File aria-hidden />, t("work.results.title"), undefined, close)}
      </nav>
      <WorkTaskList onNavigate={close} />
      <div className="mt-auto flex flex-col gap-px pt-3">
        <WorkUserMenu
          user={user}
          onLogout={onLogout}
          onSettings={() => {
            close?.();
            setSettings(true);
          }}
        />
      </div>
    </div>
  );

  // Nexus Messenger (shell/messenger-app.ts) is not Work: the messenger alone, the whole window (app/messages.css).
  if (messengerApp)
    return (
      <div className={cn("nx-messenger-app h-dvh overflow-hidden bg-surface text-foreground", titleless && "nx-titleless")}>
        {top}
        {children}
      </div>
    );
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface text-foreground">
      {top}
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label={t("web.label.app_menu")}
          data-work-menu
          style={{ width }}
          className={cn("hidden shrink-0 flex-col overflow-y-auto border-e border-line bg-background", folded ? "lg:hidden" : "lg:flex")}
        >
          {titleless && <div aria-hidden className="h-[38px] shrink-0" />}
          {/* The strip above takes its height from the column, so the person's menu stays at the foot. */}
          <div className="min-h-0 flex-1">{sidebar()}</div>
        </aside>
        {!folded && (
          // The sidebar's edge: drag it wider or narrower, as the design's does.
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t("home.work.resize")}
            aria-valuemin={WIDTH.min}
            aria-valuemax={WIDTH.max}
            aria-valuenow={width}
            tabIndex={0}
            onPointerDown={startResize}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") resize(width - 16);
              if (e.key === "ArrowRight") resize(width + 16);
            }}
            className="group relative z-10 -mx-[4px] hidden w-[8px] shrink-0 cursor-col-resize outline-none lg:block"
          >
            {/* Only a hairline shows; it darkens while the edge is held or hovered. */}
            <span
              aria-hidden
              className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent group-hover:bg-accent group-focus-visible:bg-accent"
            />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {titleless && <div aria-hidden className="h-[38px] shrink-0 bg-surface max-lg:hidden" />}
          {/* No bar over the page: on a phone, only the way to the menu. */}
          <header className="flex shrink-0 items-center px-4 py-2.5 lg:hidden">
            <button
              ref={trigger}
              type="button"
              aria-label={t("web.action.toggle_menu")}
              aria-expanded={open}
              onClick={() => setOpen(true)}
              className="grid size-9 place-items-center rounded-[8px] text-muted hover:bg-accent-soft lg:hidden"
            >
              <Menu aria-hidden className="size-4" />
            </button>
          </header>
          <main
            id="main"
            data-work-area
            tabIndex={-1}
            className="relative min-h-0 min-w-0 flex-1 overflow-y-auto bg-surface! px-4 pb-14 sm:px-8"
          >
            {children}
          </main>
        </div>
      </div>
      {titleless && (
        <button
          type="button"
          aria-label={t("web.action.toggle_menu")}
          aria-pressed={folded}
          onClick={() => setFolded((f) => !f)}
          className="fixed top-[7px] left-[84px] z-50 grid size-7 place-items-center rounded-[6px] text-muted outline-none hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring max-lg:hidden [&_svg]:size-4"
        >
          <PanelLeft aria-hidden />
        </button>
      )}
      {/* The way back to the workspace's dashboard: a round button in the top right corner (level with the phone's bar).
          Not in an app (desktop, phone), which is Work and nothing else. */}
      {!inApp && (
        <Link
          href="/account/dashboard"
          aria-label={t("home.work.dashboard")}
          title={t("home.work.dashboard")}
          className="fixed top-2.5 right-4 z-40 grid size-9 place-items-center rounded-full lg:top-4 lg:right-5 lg:size-11 border border-line bg-background text-accent no-underline shadow-[0_4px_14px_rgba(15,26,74,0.10)] outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]"
        >
          <LayoutDashboard aria-hidden />
        </Link>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          showClose={false}
          aria-describedby={undefined}
          returnFocusTo={trigger}
          className="w-[288px] overflow-y-auto bg-background p-0"
        >
          <SheetTitle className="sr-only">{t("web.label.app_menu")}</SheetTitle>
          {sidebar(() => setOpen(false))}
        </SheetContent>
      </Sheet>
      {settings && <WorkSettings open onOpenChange={setSettings} />}
      {founding && <FoundOrganisationDialog onClose={() => setFounding(false)} />}
    </div>
  );
}
