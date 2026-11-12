"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Байгууллагын тохиргоо» › «Түншлэл» (/settings/partners): how the organisation
// takes partnership requests (migration 00203) — and only those, not the join
// or service requests of «Харилцаа». Whoever holds partners.manage sets it.

import { useState } from "react";
import { Handshake } from "lucide-react";

import { Alert, Card, RadioGroup, RadioItem, Skeleton } from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { ScreenTitle } from "@/shell/page-header";
import { partnersApi, type PartnerPolicy } from "./api";
import { partnerError } from "./partner-dialogs";

const CHOICES: PartnerPolicy[] = ["manual", "organisations", "auto"];

export function PartnerSettings() {
  const { t } = useI18n();
  const [failure, setFailure] = useState("");
  const [saved, setSaved] = useState(false);
  const policy = useResource(() => partnersApi.policy(), {
    initial: null as PartnerPolicy | null,
    onError: (error) => setFailure(partnerError(error, t)),
  });

  const choose = async (next: PartnerPolicy) => {
    const before = policy.data;
    policy.setData(next);
    setFailure("");
    setSaved(false);
    try {
      await partnersApi.setPolicy(next);
      setSaved(true);
    } catch (error) {
      policy.setData(before);
      setFailure(partnerError(error, t));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <ScreenTitle icon={<Handshake />} title={t("partners.settings.title")} subtitle={t("partners.settings.subtitle")} />
      {failure ? <Alert variant="danger">{failure}</Alert> : null}
      {saved ? <Alert variant="success">{t("partners.settings.saved")}</Alert> : null}
      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <b className="text-sm text-foreground">{t("partners.policy.title")}</b>
          <span className="text-xs text-subtle">{t("partners.policy.scope")}</span>
        </div>
        {policy.data ? (
          <RadioGroup value={policy.data} onValueChange={(v) => void choose(v as PartnerPolicy)} aria-label={t("partners.policy.title")}>
            {CHOICES.map((choice) => (
              <RadioItem
                key={choice}
                value={choice}
                label={t(`partners.policy.${choice}`)}
                description={t(`partners.policy.${choice}_hint`)}
              />
            ))}
          </RadioGroup>
        ) : failure ? null : (
          <Skeleton className="h-24" />
        )}
      </Card>
    </div>
  );
}
