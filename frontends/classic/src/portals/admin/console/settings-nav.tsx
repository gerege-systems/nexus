"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's Settings in either design: its screens as tabs over the work
// area, and — as the workspace's dashboard and settings have theirs — the same
// screens listed under its row in the menu while it is open (console.tsx).

import Link from "next/link";

import { cn } from "@gerege-systems/ui";
import { usePhone } from "@/shared/hooks/use-phone";
import { PhoneBack } from "@/shared/phone-bar";
import type { ConsoleTile } from "./api";
import type { ConsoleApp, ConsoleDestination } from "./console";

/** Settings' id: the menu pins it to the bottom and draws its screens as tabs. */
export const SETTINGS_APP = "nexus.console.settings";

// The rail is drawn from GET /apps/menus: Platform, Settings and whatever the
// store has installed. When that call fails the console shows the one screen
// it does not need the server to know about — the store, under Settings — so
// an operator can still reach it. Signing out stays in the session menu either
// way.
export const FALLBACK: ConsoleTile[] = [
  {
    id: SETTINGS_APP,
    label: "cp.app.settings",
    icon: "settings",
    order: 1000,
    sections: [
      { id: "cp.group.store", label: "cp.group.store", items: [{ href: "/cp/apps", exact: true, label: "cp.apps.title", icon: "store" }] },
    ],
  },
];

// Getting started is Platform's first destination only while the site is
// closed; once it has opened there is nothing left to start, so the entry —
// and its group, empty without it — is dropped from the menu.
export const START = "/cp/start";
export function withoutStart(apps: ConsoleApp[], launched: boolean | null): ConsoleApp[] {
  if (launched !== true) return apps;
  return apps.map((app) => ({
    ...app,
    sections: app.sections
      .map((section) => ({ ...section, items: section.items.filter((item) => item.href !== START) }))
      .filter((section) => section.items.length > 0),
  }));
}

interface Nav {
  items: ConsoleDestination[];
  isOn: (item: ConsoleDestination) => boolean;
  name: (item: ConsoleDestination) => string;
}

export function SettingsTabs({ items, isOn, name, label }: Nav & { label: string }) {
  // A phone draws no tab bar: the first screen is Settings' summary (phone/settings-phone), whose rows
  // lead to the others, and each of those leads back to it.
  const phone = usePhone();
  if (phone)
    return items[0] && !isOn(items[0]) ? <PhoneBack href={items[0].href} label={label} title={name(items.find(isOn) ?? items[0])} /> : null;
  return (
    <div className="-mx-1 mb-6 max-w-full min-w-0 overflow-x-auto px-1 py-0.5">
      <nav aria-label={label} className="flex w-max gap-1 rounded-full border border-line bg-surface p-1">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isOn(item) ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-2 rounded-full px-4 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4",
              isOn(item)
                ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                : "font-semibold text-muted hover:bg-background-muted hover:text-foreground",
            )}
          >
            {item.icon}
            {name(item)}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** The screens under the menu's Settings row; `inList` where the menu is a list (the classic panel). */
export function SettingsSubItems({ items, isOn, name, onNavigate, inList = true }: Nav & { onNavigate?: () => void; inList?: boolean }) {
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
