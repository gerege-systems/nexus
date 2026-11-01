"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console on a phone (usePhone), in the 2026-10 mobile prototype's frame
// (shell/phone-frame), whichever design the desktop is in: the console's apps
// as the menu's groups, its dashboard's tabs under the dashboard's row, and
// the dashboard, the operators, the organisations, the people and the
// settings along the bottom.

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, Building2, Gauge, Settings, ShieldCheck, Users } from "lucide-react";

import { useBrand } from "@/shared/brand-context";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { PhoneFrame, type PhoneMenuGroup, type PhonePlace } from "@/shell/phone-frame";
import { initialsOf } from "@/shell/user-menu";
import { DASHBOARD, onDashboard } from "./dashboard-tabs";
import type { ConsoleApp } from "./console";

const k = (key: string) => key as TranslationKey;

export function ConsolePhone({
  rail,
  text,
  settingsId,
  operator,
  role,
  onLogout,
  inbox = "/cp/inbox",
  children,
}: {
  rail: ConsoleApp[];
  text: (entry: ConsoleApp, key: string) => string;
  /** The Settings app's id: its screens are «Бусад» › Тохиргоо in the menu and the last place along the bottom. */
  settingsId: string;
  operator: { name: string; email: string };
  role: string;
  onLogout: () => void;
  /** Where the bell goes; the console's Inbox unless the session names its own (ConsoleSession.inbox). */
  inbox?: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const under = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(href + "/"));
  const settings = rail.find((entry) => entry.id === settingsId);
  const settingsItems = settings?.sections.flatMap((section) => section.items) ?? [];
  const settingsHref = settingsItems[0]?.href ?? "/cp/config/account";
  const settingsOn = settingsItems.some((item) => under(item.href, item.exact));
  const dashboardTabs = [
    { href: DASHBOARD, label: t("home.tab.profile"), on: pathname === DASHBOARD && tab !== "activity" },
    { href: `${DASHBOARD}?tab=activity`, label: t("home.tab.activity"), on: pathname === DASHBOARD && tab === "activity" },
    { href: "/cp", label: t("web.phone.health"), on: pathname === "/cp" },
  ];
  const menu: PhoneMenuGroup[] = [
    ...rail
      .filter((entry) => entry.id !== settingsId)
      .map((entry) => ({
        heading: text(entry, entry.label),
        items: entry.sections
          .flatMap((section) => section.items)
          .map((item) => {
            const dashboard = item.href === DASHBOARD;
            return {
              href: item.href,
              label: text(entry, item.label),
              icon: item.icon,
              on: dashboard ? onDashboard(pathname) : under(item.href, item.exact),
              children: dashboard ? dashboardTabs : undefined,
            };
          }),
      })),
    ...(settings
      ? [
          {
            heading: t("web.phone.other"),
            items: [{ href: settingsHref, label: text(settings, settings.label), icon: <Settings />, on: settingsOn }],
          },
        ]
      : []),
  ];
  const has = (href: string) => rail.some((entry) => entry.sections.some((section) => section.items.some((item) => item.href === href)));
  const places: PhonePlace[] = [
    { href: DASHBOARD, label: t("web.menu.board"), full: t(k("cp.section.dashboard")), icon: <Gauge />, on: onDashboard(pathname) },
    {
      href: "/cp/operators",
      label: t(k("cp.field.operator")),
      full: t(k("cp.section.operators")),
      icon: <ShieldCheck />,
      on: under("/cp/operators"),
    },
    {
      href: "/cp/tenants",
      label: t(k("cp.field.organisation")),
      full: t(k("cp.section.tenants")),
      icon: <Building2 />,
      on: under("/cp/tenants"),
    },
    { href: "/cp/people", label: t(k("cp.field.users")), full: t(k("cp.section.people")), icon: <Users />, on: under("/cp/people") },
  ].filter((place) => has(place.href));
  // A console with none of those screens (the developer site, one app on
  // developer.*): the first screen of each of its groups goes along the bottom
  // instead, so the phone still has its places. Its front is "/" on its own
  // host (proxy.ts rewrites it), which is the first of them.
  if (places.length === 0)
    rail
      .flatMap((entry) => entry.sections.map((section) => ({ entry, item: section.items[0] })))
      .filter(({ item }) => item)
      .slice(0, 4)
      .forEach(({ entry, item }, i) =>
        places.push({
          href: item.href,
          label: text(entry, item.label),
          full: text(entry, item.label),
          icon: item.icon,
          on: under(item.href, item.exact) || (i === 0 && pathname === "/"),
        }),
      );
  if (settings)
    places.push({ href: settingsHref, label: t("web.menu.settings"), full: t("web.menu.settings"), icon: <Settings />, on: settingsOn });
  const name = operator.name || operator.email;
  const title = t(k("cp.view.title"));

  return (
    <PhoneFrame
      workspace={{ initials: initialsOf(brand.name), name: title, role }}
      workspaces={[{ key: "console", initials: initialsOf(brand.name), name: title, role, on: true, onPick: () => {} }]}
      user={{ initials: initialsOf(name), name, sub: operator.email }}
      menu={menu}
      places={places}
      bell={
        // An operator's notices are the platform's alerts: the console's Inbox (features/console/operator-dashboard).
        <Link href={inbox} aria-label={t(k("cp.section.inbox"))} className="grid place-items-center border">
          <Bell aria-hidden />
        </Link>
      }
      onLogout={onLogout}
    >
      {children}
    </PhoneFrame>
  );
}
