"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { TabLinks } from "@/shared/tab-links";
import { HomeOnly } from "@/shell/permissions";

/**
 * The person's own Тохиргоо, two tabs: how the shell looks to them (kept in
 * this browser) and their account — preferences, sign-in methods, leaving.
 * Both are the home's, so opened from inside an organisation — the account
 * menu's «Тохиргоо» — the session moves home first.
 */
export default function AccountSettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <HomeOnly>
      <div className="w-full space-y-5">
        <TabLinks
          label="web.settings.tabs"
          tabs={[
            { href: "/account/settings", label: "web.settings.tab.appearance", exact: true },
            { href: "/account/settings/account", label: "web.settings.tab.account" },
          ]}
        />
        {children}
      </div>
    </HomeOnly>
  );
}
