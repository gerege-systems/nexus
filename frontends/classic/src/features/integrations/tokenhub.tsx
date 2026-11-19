"use client";

/** Token Hub (tokenhub.mn), connected through its OpenID Connect provider like any OAuth connector: its balance. */

import React, { useEffect, useState } from "react";

import { formatMoney } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";

/** A connected Token Hub's balance and this month's spend, under its card's account name. */
export function TokenHubBalance({ id }: { id: string }) {
  const { t } = useI18n();
  const [usage, setUsage] = useState<Awaited<ReturnType<typeof api.tokenHubUsage>> | null>(null);
  useEffect(() => {
    api.tokenHubUsage(id).then(setUsage, () => setUsage(null));
  }, [id]);
  if (!usage) return null;
  return (
    <span className="flex flex-col gap-0.5 text-xs text-subtle">
      <b className="text-sm text-foreground">
        {usage.balance_mnt !== undefined
          ? t("integrations.tokenhub.balance", { amount: formatMoney(usage.balance_mnt) })
          : t("integrations.tokenhub.workspace", { name: usage.workspace || "" })}
      </b>
      {t("integrations.tokenhub.month", { amount: formatMoney(usage.month_mnt), n: usage.month_requests })}
    </span>
  );
}
