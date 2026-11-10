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
};

/**
 * The person's settings screens, each a row of «Миний тохиргоо» of its own (no tab bar): the phone's
 * way back from the look to the account reads them.
 */
export const ACCOUNT_SETTINGS_TABS: TabLink[] = [
  { href: "/account/settings", label: "web.settings.tab.account", exact: true },
  { href: "/account/settings/phone", label: "profile.phone.title" },
  { href: "/account/settings/email", label: "profile.email.verify_title" },
  { href: "/account/settings/appearance", label: "web.settings.tab.appearance" },
];

/** «Мессеж»'s tabs: the conversations, then the workspace's Inbox, Outbox, notifications and AI-sent items (app/(account)/account/messages). */
export const MESSAGES_TABS: TabLink[] = [
  { href: "/account/messages", label: "messages.view.title", exact: true },
  { href: "/account/messages/inbox", label: "web.inbox.title" },
  { href: "/account/messages/outbox", label: "web.inbox.sent" },
  { href: "/account/messages/notifications", label: "web.notifications.title" },
  // A home's only (messages/layout.tsx leaves it out in an organisation): what the person's AI assistants sent.
  { href: "/account/messages/received", label: "home.received.title" },
];
