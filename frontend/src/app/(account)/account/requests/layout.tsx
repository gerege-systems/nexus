"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useAccess } from "@/shell/access";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { TIME_ZONE } from "@/shared/datetime";
import { REQUESTS_TABS } from "@/shared/settings-tabs";
import { TabLinks } from "@/shared/tab-links";
import { isHome } from "@/shell/workspace-kind.mjs";

/**
 * «Хүсэлт», in either workspace, and its first screen: a greeting and the
 * workspace's name over the person's Inbox (Ирсэн) and Outbox (Илгээсэн), two
 * tabs that are routes of their own (features/home/inbox, outbox).
 */
export default function RequestsLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { me } = useAccess();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hour12: false }).format(new Date())) % 24;
  const greet: TranslationKey =
    hour < 12 ? "core.dashboard.greet_morning" : hour < 18 ? "core.dashboard.greet_day" : "core.dashboard.greet_evening";
  const firstName = (me?.name || "").trim(); // the whole name, family and given
  // A home is the citizen's own: their name, as an organisation shows its.
  const home = isHome({ kind: me?.workspace_kind });
  const place = home ? me?.name : me?.tenant_name;
  const tabs = home ? REQUESTS_TABS : REQUESTS_TABS.filter((tab) => tab.href !== "/account/requests/received");
  return (
    <div className="flex w-full flex-col gap-4">
      <header className="min-w-0 space-y-1.5">
        {firstName ? <p className="text-sm font-semibold text-subtle">{t(greet, { name: firstName })}</p> : null}
        <h1 className="truncate text-[28px] leading-[1.1] tracking-[-0.03em] text-foreground">{place || t("web.requests.title")}</h1>
        <p className="text-sm text-subtle">{t("web.requests.sub")}</p>
      </header>
      <TabLinks label="web.requests.title" tabs={tabs} />
      {children}
    </div>
  );
}
