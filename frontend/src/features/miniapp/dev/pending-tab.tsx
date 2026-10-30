"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { EmptyState } from "@gerege-systems/ui";
import { Hourglass } from "lucide-react";
import { useI18n } from "@/shared/i18n";

/**
 * A tab whose screen is still to come, said plainly rather than left blank.
 * Only the placeholder tab files use it (TerminalsTab, SubMerchantsTab,
 * SettlementsTab until their packages land); remove it with the last of them.
 */
export function PendingTab({ tab }: { tab: string }) {
  const { t } = useI18n();
  return (
    <EmptyState
      className="motion-appear rounded-xl border border-line bg-surface py-16"
      icon={<Hourglass />}
      title={t("miniapp.pending.title", { tab: t(`miniapp.tab.${tab}`) })}
      description={t("miniapp.pending.body")}
    />
  );
}
