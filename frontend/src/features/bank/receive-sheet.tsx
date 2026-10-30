"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { Button } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import type { WalletAccount } from "@/features/bank/api";
import { StackedSheet, appear } from "@/features/landing/motion";
import { CopyButton } from "./parts";
import { groupAccountNumber, groupIban } from "./format";

/**
 * Receiving is telling someone where to pay: each account's IBAN and number,
 * under the name the payer will see, each a tap away from the clipboard.
 */
export function ReceiveSheet({
  open,
  onOpenChange,
  accounts,
  onOpenAccount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: WalletAccount[];
  onOpenAccount: () => void;
}) {
  const { t } = useI18n();
  const receiving = accounts.filter((account) => account.status !== "closed");
  return (
    <StackedSheet open={open} onOpenChange={onOpenChange} title={t("bank.receive.title")} description={t("bank.receive.subtitle")}>
      {receiving.length === 0 ? (
        <div className="space-y-3 text-sm text-muted">
          <p>{t("bank.receive.no_account")}</p>
          <Button variant="primary" onClick={onOpenAccount}>
            {t("bank.action.open_account")}
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {receiving.map((account, i) => {
            const anim = appear(i);
            return (
              <li key={account.id} className={`rounded-lg border border-line p-4 ${anim.className}`} style={anim.style}>
                <p className="text-sm font-semibold text-foreground">{account.name}</p>
                <p className="text-xs text-muted">{t("bank.receive.holder", { name: account.holder_name })}</p>
                <dl className="mt-3 space-y-2">
                  <div>
                    <dt className="text-xs text-muted">IBAN</dt>
                    <dd className="flex items-center justify-between gap-2 font-mono text-sm text-foreground">
                      <span className="break-all">{groupIban(account.iban)}</span>
                      <CopyButton value={account.iban} label={t("bank.action.copy_iban")} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t("bank.account.number")}</dt>
                    <dd className="flex items-center justify-between gap-2 font-mono text-sm text-foreground">
                      <span>{groupAccountNumber(account.account_number)}</span>
                      <CopyButton value={account.account_number} label={t("bank.action.copy_number")} />
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </StackedSheet>
  );
}
