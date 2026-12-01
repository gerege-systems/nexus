"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's Settings: each of its screens is a row of the menu (console.tsx). On a phone the first
// is the summary the others lead back to (SettingsTabs, named for the tab bar a computer once drew).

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
  // A phone's first Settings screen is its summary (phone/settings-phone), whose rows lead to the others, and
  // each of those leads back to it. A computer draws none: every screen is its own row in the menu.
  const phone = usePhone();
  if (phone)
    return items[0] && !isOn(items[0]) ? <PhoneBack href={items[0].href} label={label} title={name(items.find(isOn) ?? items[0])} /> : null;
  return null;
}
