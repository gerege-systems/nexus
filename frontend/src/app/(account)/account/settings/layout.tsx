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
  const phone = usePhone();
  // A phone draws the settings' tray over each page that is a row of the menu (shell/workspace-phone);
  // the phone number and the e-mail, reached from «Аюулгүй байдал», lead back to it.
  const sub = tabs.find((tab) => tab.href !== tabs[0].href && pathname.startsWith(tab.href) && !tab.href.endsWith("/appearance"));
  if (phone && sub)
    return (
      <HomeOnly>
        <PhoneBack href={tabs[0].href} label={t("web.settings.security.title")} title={t(sub.label)} />
        {children}
      </HomeOnly>
    );
  return (
    <HomeOnly>
      <div className="w-full space-y-5">{children}</div>
    </HomeOnly>
  );
}
