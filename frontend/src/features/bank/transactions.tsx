"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Select, SelectContent, SelectItem, SelectTrigger, Skeleton, cn } from "@gerege-systems/ui";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { describeError } from "@/shared/api/error";
import { formatDay, formatMoment } from "@/shared/datetime";
import { bankApi, type WalletAccount, type WalletTransaction } from "@/features/bank/api";
import { appear } from "@/shared/motion";
import { money, signedAmount } from "./format";

const PAGE = 25;

/** One movement: which way, with whom, how much, and the fee when there was one. */
export function TransactionRow({ tx, hidden, index }: { tx: WalletTransaction; hidden: boolean; index: number }) {
  const { t } = useI18n();
  const incoming = tx.direction === "credit";
  const amount = signedAmount(tx);
  const who = tx.counterparty?.name || tx.description || t("bank.transactions.movement");
  const anim = appear(index);
  return (
    <li className={cn("flex items-center gap-3 px-4 py-3", anim.className)} style={anim.style}>
      <span
        aria-hidden
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full",
          incoming ? "bg-success-soft text-success" : "bg-surface-2 text-muted",
        )}
      >
        {incoming ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{who}</p>
        <p className="truncate text-xs text-muted">
          {formatMoment(tx.created_at)}
          {tx.counterparty?.name && tx.description ? ` · ${tx.description}` : ""}
        </p>
      </div>
      <div className="text-end">
        <p className={cn("tabular text-sm font-semibold", incoming ? "text-success" : "text-foreground")}>
          <span className="sr-only">{incoming ? t("bank.transactions.in") : t("bank.transactions.out")} </span>
          {hidden ? money(0, true) : `${amount > 0 ? "+" : "−"}${money(Math.abs(amount))}`}
        </p>
        {tx.fee > 0 && !hidden ? (
          <p className="tabular text-xs text-muted">{t("bank.transactions.fee", { amount: money(tx.fee) })}</p>
        ) : null}
      </div>
    </li>
  );
}

/**
 * Every movement on one account, newest first, a page at a time. The next page
 * starts before the last one's `next_before`, exactly as the server returned
 * it; null means there is nothing older.
 */
export function TransactionsPanel({ accounts, hidden }: { accounts: WalletAccount[]; hidden: boolean }) {
  const { t } = useI18n();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [items, setItems] = useState<WalletTransaction[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // A slow first page for the old account must not land on top of the new one's.
  const request = useRef(0);

  const load = useCallback(
    async (before?: string) => {
      if (!accountId) return;
      const id = ++request.current;
      setLoading(true);
      setError("");
      try {
        const page = await bankApi.walletTransactions(accountId, { limit: PAGE, before });
        if (id !== request.current) return;
        setItems((current) => (before ? [...current, ...page.data] : page.data));
        setNext(page.next_before);
      } catch (err) {
        if (id === request.current) setError(describeError(err, t));
      } finally {
        if (id === request.current) setLoading(false);
      }
    },
    [accountId, t],
  );

  useEffect(() => {
    setItems([]);
    setNext(null);
    void load();
  }, [load]);

  // Grouped by day, in the order the server sent them.
  const days: { day: string; rows: { tx: WalletTransaction; index: number }[] }[] = [];
  items.forEach((tx, index) => {
    const day = formatDay(tx.created_at);
    const last = days[days.length - 1];
    if (last && last.day === day) last.rows.push({ tx, index });
    else days.push({ day, rows: [{ tx, index }] });
  });

  return (
    <div className="space-y-4">
      {accounts.length > 1 ? (
        <div className="max-w-xs">
          <Select value={accountId} onValueChange={setAccountId}>
            <SelectTrigger aria-label={t("bank.transactions.account")} />
            <SelectContent>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.name} · {account.account_number}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      {error ? (
        <Alert variant="danger" live>
          {error}
        </Alert>
      ) : null}

      <Card padding="none">
        {items.length === 0 && loading ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">{t("bank.transactions.empty")}</p>
        ) : (
          days.map((group) => (
            <section key={group.day} aria-label={group.day}>
              <h3 className="sticky top-0 z-[1] border-b border-line bg-surface-2 px-4 py-1.5 text-xs font-medium text-muted">
                {group.day}
              </h3>
              <ul className="divide-y divide-line">
                {group.rows.map(({ tx, index }) => (
                  // The stagger restarts with each page, so a loaded page arrives the way the first did.
                  <TransactionRow key={tx.id} tx={tx} hidden={hidden} index={index % PAGE} />
                ))}
              </ul>
            </section>
          ))
        )}
      </Card>

      {next ? (
        <div className="flex justify-center">
          <Button variant="outline" loading={loading} onClick={() => void load(next)}>
            {t("bank.transactions.more")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
