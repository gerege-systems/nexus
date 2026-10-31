"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { Inbox } from "lucide-react";

import { useI18n } from "@/shared/i18n";
import { SETTINGS_TABS } from "@/shared/settings-tabs";
import { TabLinks } from "@/shared/tab-links";
import { PageHeader } from "@/shell/page-header";

/**
 * «Хүсэлт», in either workspace: the person's Inbox (Ирсэн) and Outbox
 * (Илгээсэн) as two tabs that are routes of their own (features/home/inbox, outbox).
 */
export default function RequestsLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader
        icon={<Inbox className="size-6 text-accent" aria-hidden />}
        title={t("web.requests.title")}
        subtitle={t("web.requests.sub")}
      />
      <TabLinks label="web.requests.title" tabs={SETTINGS_TABS["/account/requests"]} />
      {children}
    </div>
  );
}
