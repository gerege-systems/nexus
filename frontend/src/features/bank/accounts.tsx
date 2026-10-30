"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { Card, cn } from "@gerege-systems/ui";
import { Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import type { WalletAccount } from "@/features/bank/api";
import { appear } from "@/shared/motion";
import { AccountStatusBadge, CopyButton } from "./parts";
import { groupAccountNumber, groupIban, money } from "./format";

/** One account as a card: its name and state, the balance, and the two numbers someone pays it by. */
export function AccountCard({ account, hidden, index }: { account: WalletAccount; hidden: boolean; index: number }) {
  const { t } = useI18n();
  const anim = appear(index);
  return (
    <Card padding="lg" className={cn("flex flex-col gap-4", anim.className)} style={anim.style}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground">{account.name || t("bank.account.default_name")}</h3>
          <p className="truncate text-xs text-muted">{account.holder_name}</p>
        </div>
        <AccountStatusBadge status={account.status} />
      </div>
      <div>
        <p className="tabular text-2xl font-semibold tracking-tight text-foreground">
          {money(account.balances?.ledger ?? account.balance, hidden, account.currency)}
        </p>
        <p className="text-xs text-muted">
          {t("bank.balance.available", { amount: money(account.balances?.available ?? account.balance, hidden, account.currency) })}
        </p>
      </div>
      {account.status === "frozen" && account.status_reason ? <p className="text-xs text-warning">{account.status_reason}</p> : null}
      <dl className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted">{t("bank.account.number")}</dt>
          <dd className="flex items-center gap-1 font-mono text-foreground">
            {groupAccountNumber(account.account_number)}
            <CopyButton value={account.account_number} label={t("bank.action.copy_number")} />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted">IBAN</dt>
          <dd className="flex min-w-0 items-center gap-1 font-mono text-foreground">
            <span className="truncate">{groupIban(account.iban)}</span>
            <CopyButton value={account.iban} label={t("bank.action.copy_iban")} />
          </dd>
        </div>
      </dl>
    </Card>
  );
}

/** The accounts tab: every account, and a way to open another. */
export function AccountsPanel({ accounts, hidden, onOpen }: { accounts: WalletAccount[]; hidden: boolean; onOpen: () => void }) {
  const { t } = useI18n();
  const add = appear(accounts.length);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {accounts.map((account, i) => (
        <AccountCard key={account.id} account={account} hidden={hidden} index={i} />
      ))}
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "motion-press flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line text-sm font-medium text-muted hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2",
          add.className,
        )}
        style={add.style}
      >
        <Plus className="size-5" aria-hidden />
        {t("bank.action.open_account")}
      </button>
    </div>
  );
}
