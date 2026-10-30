"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { SETTINGS_TABS } from "@/shared/settings-tabs";
import { TabLinks } from "@/shared/tab-links";
import { useAccess } from "@/shell/permissions";

/** The organisation's «Тохиргоо»: one entry in the menu (/settings), its screens as tabs. */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAccess();
  const tabs = SETTINGS_TABS["/settings"].filter((tab) => !tab.admin || isAdmin);
  return (
    <div className="w-full space-y-5">
      {tabs.length > 1 ? <TabLinks tabs={tabs} label="web.settings.tabs" /> : null}
      {children}
    </div>
  );
}
