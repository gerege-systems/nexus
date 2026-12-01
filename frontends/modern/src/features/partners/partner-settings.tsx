"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Түншлэлийн хүсэлт», a base service of «Үйлчилгээний хүртээл» (/org/settings/services): how the
// organisation takes partnership requests (migration 00203) — and only those, not the join or
// service requests of «Харилцаа». Whoever holds partners.manage sets it.

import { useState } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { partnersApi, type PartnerPolicy } from "./api";
import { partnerError } from "./partner-dialogs";

const CHOICES: PartnerPolicy[] = ["manual", "organisations", "auto"];

/** One row of «Суурь үйлчилгээ»: who becomes a partner and how. */
export function PartnerPolicyRow() {
  const { t } = useI18n();
  const [failure, setFailure] = useState("");
  const policy = useResource(() => partnersApi.policy(), {
    initial: null as PartnerPolicy | null,
    onError: (error) => setFailure(partnerError(error, t)),
  });

  const choose = async (next: PartnerPolicy) => {
    const before = policy.data;
    policy.setData(next);
    setFailure("");
    try {
      await partnersApi.setPolicy(next);
    } catch (error) {
      policy.setData(before);
      setFailure(partnerError(error, t));
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4 last:border-b-0">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-sm text-foreground">{t("partners.settings.title")}</b>
        <span className={failure ? "text-xs text-danger" : "text-xs text-subtle"}>
          {failure || (policy.data ? t(`partners.policy.${policy.data}_hint`) : t("partners.settings.subtitle"))}
        </span>
      </div>
      {policy.data ? (
        <Select value={policy.data} onValueChange={(v) => void choose(v as PartnerPolicy)}>
          <SelectTrigger className="w-80" aria-label={t("partners.policy.title")} />
          <SelectContent>
            {CHOICES.map((choice) => (
              <SelectItem key={choice} value={choice}>
                {t(`partners.policy.${choice}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : failure ? null : (
        <Skeleton className="h-9 w-80" />
      )}
    </li>
  );
}
