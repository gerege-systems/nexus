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
import { ACCOUNT_SETTINGS_TABS as tabs } from "@/shared/settings-tabs";
import { HomeOnly } from "@/shell/permissions";

/**
 * The person's own settings: their account — preferences, sign-in methods, leaving — and how the
 * shell looks to them, each a screen of its own (rows of «Миний тохиргоо»). Both are the home's, so
 * opened from inside an organisation — the account menu's «Тохиргоо» — the session moves home first.
 */
export default function AccountSettingsLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  // A phone draws no tab bar: the account is Тохиргоо's summary (features/profile/settings-phone),
  // whose rows lead to the look, and the look leads back to it.
  if (usePhone())
    return (
      <HomeOnly>
        {pathname !== tabs[0].href ? (
          <PhoneBack
            href={tabs[0].href}
            label={t("web.menu.settings")}
            title={t((tabs.find((tab) => pathname.startsWith(tab.href) && tab !== tabs[0]) ?? tabs[1]).label)}
          />
        ) : null}
        {children}
      </HomeOnly>
    );
  return (
    <HomeOnly>
      <div className="w-full space-y-5">{children}</div>
    </HomeOnly>
  );
}
