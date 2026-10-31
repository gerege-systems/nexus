/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { TabLink } from "@/shared/tab-links";

/**
 * The settings screens' tabs, by the menu entry that opens them: the screens'
 * own tab bars (app/(organisation)/settings, app/(account)/account/settings)
 * and the sidebar, which lists them under that entry as it lists the
 * dashboard's, read the same list. `admin` is an administrator's only.
 */
export const SETTINGS_TABS: Record<string, (TabLink & { admin?: boolean })[]> = {
  "/settings": [
    // The organisation's record, its defaults and its door: the first tab, where «Тохиргоо» lands.
    // Everyone who may open Тохиргоо sees the record; only an administrator edits it.
    { href: "/settings/general", label: "web.settings.tab.general" },
    { href: "/settings/access", label: "web.settings.tab.access" },
    // The connectors and the App Store are rows of «Тохиргоо» of their own (backend workspace/menu), not tabs.
  ],
  // Not settings, but read the same way: «Хүсэлт» is the Inbox, the Outbox and what the apps told (app/(account)/account/requests).
  "/account/requests": [
    { href: "/account/requests", label: "web.inbox.title", exact: true },
    { href: "/account/requests/outbox", label: "web.inbox.sent" },
    { href: "/account/requests/notifications", label: "web.notifications.title" },
  ],
  "/account/settings": [
    // The account first: the menu's and the account menu's «Тохиргоо» land on it.
    { href: "/account/settings", label: "web.settings.tab.account", exact: true },
    { href: "/account/settings/appearance", label: "web.settings.tab.appearance" },
  ],
};
