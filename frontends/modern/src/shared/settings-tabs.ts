/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { TranslationKey } from "@/shared/i18n";

export interface TabLink {
  href: string;
  label: TranslationKey;
  /** Active only on this address, not on the ones under it (a parent route's own tab). */
  exact?: boolean;
}

/**
 * The settings screens' tabs, by the menu entry that opens them: the screens'
 * own tab bars (app/(organisation)/org/[org]/settings)
 * and the sidebar, which lists them under that entry as it lists the
 * dashboard's, read the same list. `admin` is an administrator's only.
 */
export const SETTINGS_TABS: Record<string, (TabLink & { admin?: boolean })[]> = {
  "/org/settings": [
    // The organisation's record, its defaults and its door: the first tab, where «Тохиргоо» lands.
    // Everyone who may open Тохиргоо sees the record; only an administrator edits it.
    { href: "/org/settings/general", label: "web.settings.tab.general" },
    { href: "/org/settings/access", label: "web.settings.tab.access" },
    // The connectors and the App Store are rows of «Тохиргоо» of their own (backend workspace/menu), not tabs.
  ],
};
