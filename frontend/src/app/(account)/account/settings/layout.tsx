"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { usePathname } from "next/navigation";

import { usePhone } from "@/shared/hooks/use-phone";
import { useI18n } from "@/shared/i18n";
import { PhoneBack } from "@/shared/phone-bar";
import { SETTINGS_TABS } from "@/shared/settings-tabs";
import { TabLinks } from "@/shared/tab-links";
import { HomeOnly } from "@/shell/permissions";

/**
 * The person's own Тохиргоо, two tabs: how the shell looks to them (kept in
 * this browser) and their account — preferences, sign-in methods, leaving.
 * Both are the home's, so opened from inside an organisation — the account
 * menu's «Тохиргоо» — the session moves home first.
 */
export default function AccountSettingsLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const tabs = SETTINGS_TABS["/account/settings"];
  // A phone draws no tab bar: the account is Тохиргоо's summary (features/profile/settings-phone),
  // whose rows lead to the look, and the look leads back to it.
  if (usePhone())
    return (
      <HomeOnly>
        {pathname !== tabs[0].href ? <PhoneBack href={tabs[0].href} label={t("web.menu.settings")} title={t(tabs[1].label)} /> : null}
        {children}
      </HomeOnly>
    );
  return (
    <HomeOnly>
      <div className="w-full space-y-5">
        <TabLinks label="web.settings.tabs" tabs={tabs} />
        {children}
      </div>
    </HomeOnly>
  );
}
