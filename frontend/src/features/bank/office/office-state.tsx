"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { EmptyState, ErrorState } from "@gerege-systems/ui";
import { Landmark, ShieldOff } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { describeError, errorStatus } from "@/shared/api/error";

/**
 * What a back-office screen shows when its first request failed.
 *
 * Two of the answers are not faults and are not drawn as faults. 503: the
 * module has no ledger on this deployment, or the app is switched off. 403:
 * the back office belongs to the bank's operator organisation
 * (BANK_OPERATOR_TENANT_ID), and an organisation that installed the app from
 * the store reaches its menus without reaching the ledger — the safe default
 * for "who may freeze accounts" is nobody else.
 */
export function OfficeState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useI18n();
  const status = errorStatus(error);
  if (status === 503) {
    return (
      <EmptyState
        className="motion-appear rounded-xl border border-line bg-surface py-16"
        icon={<Landmark />}
        title={t("bank.state.off_title")}
        description={t("bank.office.off_body")}
      />
    );
  }
  if (status === 403) {
    return (
      <EmptyState
        className="motion-appear rounded-xl border border-line bg-surface py-16"
        icon={<ShieldOff />}
        title={t("bank.office.operator_only_title")}
        description={t("bank.office.operator_only_body")}
      />
    );
  }
  return <ErrorState variant="generic" description={describeError(error, t)} onRetry={onRetry} />;
}
