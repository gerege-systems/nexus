"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's Хянах самбар as three tabs: the operator's own overview and
// activity (/cp/profile, ?tab=activity) and the platform's health, which keeps
// its address (/cp) so every link to it still lands. The console frame draws
// the tab bar over either page (as it does Settings'); the menu lists the same three under its Хянах самбар row
// (portals/admin/console/console.tsx), and the health has no row of its own.

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { cn } from "@gerege-systems/ui";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { usePhone } from "@/shared/hooks/use-phone";
import { PhonePageHead, PhoneSubTabs } from "@/shared/phone-ui";

/** The menu entry the tabs hang under. */
export const DASHBOARD = "/cp/profile";

const TABS: { href: string; label: TranslationKey; on: (pathname: string, tab: string | null) => boolean }[] = [
  { href: DASHBOARD, label: "home.tab.profile", on: (p, tab) => p === DASHBOARD && tab !== "activity" },
  { href: `${DASHBOARD}?tab=activity`, label: "home.tab.activity", on: (p, tab) => p === DASHBOARD && tab === "activity" },
  // The console dictionary (shared/i18n/addons/cp) is registered with the console, not typed with the core.
  // The tab and the menu say it short; the page itself keeps «Платформын эрүүл мэнд» as its heading.
  { href: "/cp", label: "web.phone.health", on: (p) => p === "/cp" },
];

/** Whether the address is one of the dashboard's tabs: its menu row is the current one. */
export const onDashboard = (pathname: string) => pathname === DASHBOARD || pathname === "/cp";

function useTabs() {
  const { t } = useI18n();
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  return TABS.map((item) => ({ href: item.href, label: t(item.label), icon: null, on: item.on(pathname, tab) }));
}

function Bar() {
  const tabs = useTabs();
  const { t } = useI18n();
  return (
    <nav
      aria-label={t("home.tab.label")}
      className="flex w-max max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.on ? "page" : undefined}
          className={cn(
            "motion-press inline-flex h-9 items-center rounded-full px-4 text-sm whitespace-nowrap",
            tab.on ? "bg-accent-soft font-bold text-accent-subtle-foreground" : "font-semibold text-muted hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

/** The phone's: the three as pills in a white track. */
function PhoneBar() {
  const { t } = useI18n();
  const tabs = useTabs().map((tab) => ({ ...tab, key: tab.href }));
  return <PhoneSubTabs label={t("home.tab.label")} items={tabs} />;
}

interface SubNav {
  items: { href: string; label: string }[];
  isOn: (item: { href: string }) => boolean;
  name: (item: { href: string; label: string }) => string;
  onNavigate?: () => void;
  inList?: boolean;
}

/** The dashboard's three under its menu row; `inList` where the menu is a list (the classic panel). */
function SubItems({ items, isOn, name, onNavigate, inList = true }: SubNav) {
  const list = (
    <ul className="ms-[21px] mt-0.5 mb-1 flex flex-col gap-0.5 border-s-[1.5px] border-line ps-3">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            onClick={onNavigate}
            aria-current={isOn(item) ? "true" : undefined}
            className={cn(
              "flex h-8 items-center rounded-[8px] px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isOn(item)
                ? "bg-accent-soft font-bold text-accent-subtle-foreground shadow-[inset_2px_0_0_var(--accent)] dark:bg-accent-soft"
                : "font-semibold text-subtle hover:text-foreground",
            )}
          >
            {name(item)}
          </Link>
        </li>
      ))}
    </ul>
  );
  return inList ? <li>{list}</li> : list;
}

function Sub({ onNavigate, inList }: { onNavigate?: () => void; inList?: boolean }) {
  const tabs = useTabs();
  return (
    <SubItems
      items={tabs}
      isOn={(item) => tabs.find((tab) => tab.href === item.href)?.on ?? false}
      name={(item) => item.label}
      onNavigate={onNavigate}
      inList={inList}
    />
  );
}

/**
 * The dashboard's head over its pages: the greeting, then the tab bar — the
 * same on all three, so the tabs do not move as one is chosen. ?tab= is read
 * through useSearchParams, which Next wants inside a boundary.
 */
export function DashboardTabs({ name }: { name: string }) {
  const { t } = useI18n();
  if (usePhone())
    return (
      <>
        <PhonePageHead title={t("home.view.greeting", { name })} sub={t("cp.profile.lede" as TranslationKey)} />
        <Suspense fallback={null}>
          <PhoneBar />
        </Suspense>
      </>
    );
  return (
    <>
      <header className="mb-5 min-w-0">
        <h1 className="truncate text-2xl font-semibold text-foreground">{t("home.view.greeting", { name })}</h1>
        <p className="truncate text-sm text-muted">{t("cp.profile.lede" as TranslationKey)}</p>
      </header>
      <Suspense fallback={null}>
        <Bar />
      </Suspense>
    </>
  );
}

/** The same tabs under the menu's Хянах самбар row, while one of them is open. */
export function DashboardSubItems({ href, onNavigate, inList }: { href: string; onNavigate?: () => void; inList?: boolean }) {
  const pathname = usePathname();
  if (href !== DASHBOARD || !onDashboard(pathname)) return null;
  return (
    <Suspense fallback={null}>
      <Sub onNavigate={onNavigate} inList={inList} />
    </Suspense>
  );
}
