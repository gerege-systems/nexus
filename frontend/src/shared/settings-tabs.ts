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
    // How the organisation works — its defaults and its door — rather than who it is (that is Профайл).
    { href: "/settings/general", label: "web.settings.tab.general", admin: true },
    { href: "/settings/access", label: "web.settings.tab.access" },
    // The connectors are an administrator's, as their API is.
    { href: "/settings/integrations", label: "web.settings.tab.integrations", admin: true },
  ],
  "/account/settings": [
    // The account first: the menu's and the account menu's «Тохиргоо» land on it.
    { href: "/account/settings", label: "web.settings.tab.account", exact: true },
    { href: "/account/settings/appearance", label: "web.settings.tab.appearance" },
  ],
};
