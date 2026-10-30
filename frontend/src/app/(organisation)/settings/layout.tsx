"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { usePathname } from "next/navigation";

import { usePhone } from "@/shared/hooks/use-phone";
import { PhoneBack } from "@/shared/phone-bar";
import { useI18n } from "@/shared/i18n";
import { SETTINGS_TABS } from "@/shared/settings-tabs";
import { TabLinks } from "@/shared/tab-links";
import { useAccess } from "@/shell/permissions";

/** The organisation's «Тохиргоо»: one entry in the menu (/settings), its screens as tabs. */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAccess();
  const tabs = SETTINGS_TABS["/settings"].filter((tab) => !tab.admin || isAdmin);
  const { t } = useI18n();
  const pathname = usePathname();
  // A phone draws no tab bar: the first tab is Тохиргоо's summary (features/organisation/settings-phone),
  // whose rows lead to the others, and each of those leads back to it — but the members (/settings/access),
  // a place of their own along the bottom.
  const phone = usePhone();
  if (phone)
    return (
      <>
        {pathname !== tabs[0].href && pathname !== "/settings/access" ? (
          <PhoneBack
            href={tabs[0].href}
            label={t("web.menu.settings")}
            title={t(tabs.find((tab) => pathname.startsWith(tab.href))?.label ?? "web.settings.tab.integrations")}
          />
        ) : null}
        {children}
      </>
    );
  return (
    <div className="w-full space-y-5">
      {/* «Ерөнхий»'s two tabs; the connectors are a row of their own, with none. */}
      {tabs.length > 1 && tabs.some((tab) => pathname.startsWith(tab.href)) ? <TabLinks tabs={tabs} label="web.settings.tabs" /> : null}
      {children}
    </div>
  );
}
