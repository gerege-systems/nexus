"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { TabLinks, type TabLink } from "@/shared/tab-links";
import { useAccess } from "@/shell/permissions";

// The organisation's «Тохиргоо»: one entry in the menu (/settings), its two
// screens as tabs. The connectors are an administrator's, as their API is.
const TABS: (TabLink & { admin?: boolean })[] = [
  { href: "/settings/access", label: "web.settings.tab.access" },
  { href: "/settings/integrations", label: "web.settings.tab.integrations", admin: true },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAccess();
  const tabs = TABS.filter((tab) => !tab.admin || isAdmin);
  return (
    <div className="w-full space-y-5">
      {tabs.length > 1 ? <TabLinks tabs={tabs} label="web.settings.tabs" /> : null}
      {children}
    </div>
  );
}
