"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  cn,
  toast,
} from "@gerege-systems/ui";
import { Lock, LockOpen, Users } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { describeError } from "@/shared/api/error";
import { formatDay } from "@/shared/datetime";
import { bankApi, type BankCustomer, type WalletAccount } from "@/features/bank/api";
import { PageHeader } from "@/shell/page-header";
import { StackedSheet, appear, useSheetHost } from "@/shared/motion";
import { AccountStatusBadge } from "../parts";
import { groupIban, money } from "../format";
import { OfficeState } from "./office-state";
import { ReasonSheet } from "./reason-sheet";

const ANY = "any";
const TIERS = ["none", "basic", "verified", "company"] as const;
const STATUSES = ["active", "blocked", "closed"] as const;

/**
 * The bank's customers, newest first, a hundred at a time; one opens into its
 * accounts, and an account can be frozen or unfrozen from there with a reason.
 */
export function OfficeCustomers() {
  const { t } = useI18n();
  const { can } = useAccess();
  const host = useSheetHost();
  const [tier, setTier] = useState<string>(ANY);
  const [status, setStatus] = useState<string>(ANY);
  const [customers, setCustomers] = useState<BankCustomer[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<BankCustomer | null>(null);
  const request = useRef(0);

  const load = useCallback(
    async (after?: string) => {
      const id = ++request.current;
      setLoading(true);
      try {
        const page = await bankApi.officeCustomers({
          kyc_tier: tier === ANY ? undefined : tier,
          status: status === ANY ? undefined : status,
          cursor: after,
        });
        if (id !== request.current) return;
        setCustomers((current) => (after ? [...current, ...(page.data || [])] : page.data || []));
        setCursor(page.next_cursor);
        setError(null);
      } catch (err) {
        if (id === request.current) setError(err);
      } finally {
        if (id === request.current) setLoading(false);
      }
    },
    [tier, status],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const header = (
    <PageHeader
      icon={<Users className="size-5" />}
      title={t("bank.office.customers_title")}
      subtitle={t("bank.office.customers_subtitle")}
    />
  );

  if (error && customers.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        <OfficeState error={error} onRetry={() => void load()} />
      </div>
    );
  }

  return (
    <div className="space-y-6" {...host}>
      {header}
      <div className="flex flex-wrap gap-2">
        <Select value={tier} onValueChange={setTier}>
          <SelectTrigger size="sm" className="w-48" aria-label={t("bank.office.kyc_tier")} />
          <SelectContent>
            <SelectItem value={ANY}>{t("bank.office.any_tier")}</SelectItem>
            {TIERS.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`bank.kyc.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger size="sm" className="w-48" aria-label={t("bank.office.customer_status")} />
          <SelectContent>
            <SelectItem value={ANY}>{t("bank.office.any_status")}</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`bank.customer.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? <Alert variant="danger">{describeError(error, t)}</Alert> : null}

      <Card padding="none">
        {loading && customers.length === 0 ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : customers.length === 0 ? (
          <EmptyState className="py-12" icon={<Users />} title={t("bank.office.no_customers")} />
        ) : (
          <Table containerClassName="rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead>{t("bank.office.customer")}</TableHead>
                <TableHead>{t("bank.office.kyc_tier")}</TableHead>
                <TableHead>{t("bank.office.customer_status")}</TableHead>
                <TableHead>{t("bank.office.since")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((customer, i) => {
                const anim = appear(i % 100);
                return (
                  <TableRow
                    key={customer.id}
                    className={cn("cursor-pointer", anim.className)}
                    style={anim.style}
                    onClick={() => setSelected(customer)}
                  >
                    <TableCell className="font-medium">
                      {/* The row is clickable; the button is the same action for a keyboard and a screen reader. */}
                      <button
                        type="button"
                        className="text-start hover:underline focus-visible:underline"
                        onClick={() => setSelected(customer)}
                      >
                        {customer.name || customer.external_id}
                      </button>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="subtle"
                        tone={customer.kyc_tier === "verified" ? "success" : customer.kyc_tier === "company" ? "info" : "neutral"}
                      >
                        {t(`bank.kyc.${customer.kyc_tier}`)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="subtle"
                        tone={customer.status === "active" ? "success" : customer.status === "blocked" ? "danger" : "neutral"}
                        dot
                      >
                        {t(`bank.customer.${customer.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted">{formatDay(customer.created_at)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {cursor ? (
        <div className="flex justify-center">
          <Button variant="outline" loading={loading} onClick={() => void load(cursor)}>
            {t("bank.transactions.more")}
          </Button>
        </div>
      ) : null}

      <CustomerSheet customer={selected} canManage={can("bank.manage")} onClose={() => setSelected(null)} />
    </div>
  );
}

/** One customer's accounts, each with the act its state allows. */
function CustomerSheet({ customer, canManage, onClose }: { customer: BankCustomer | null; canManage: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const [accounts, setAccounts] = useState<WalletAccount[] | null>(null);
  const [error, setError] = useState("");
  const [acting, setActing] = useState<{ account: WalletAccount; freeze: boolean } | null>(null);
  // The last customer shown, so the sheet keeps its content while it slides out.
  const [shown, setShown] = useState<BankCustomer | null>(customer);

  useEffect(() => {
    if (!customer) return;
    setShown(customer);
    setAccounts(null);
    setError("");
    let alive = true;
    bankApi
      .officeCustomerAccounts(customer.external_id)
      .then((result) => alive && setAccounts(result.accounts || []))
      .catch((err) => alive && setError(describeError(err, t)));
    return () => {
      alive = false;
    };
  }, [customer, t]);

  async function change(reason: string) {
    if (!acting) return;
    const updated = acting.freeze
      ? await bankApi.freezeAccount(acting.account.id, reason)
      : await bankApi.unfreezeAccount(acting.account.id, reason);
    setAccounts((current) => current?.map((account) => (account.id === updated.id ? updated : account)) ?? null);
    toast({ variant: "success", title: acting.freeze ? t("bank.office.frozen_done") : t("bank.office.unfrozen_done") });
  }

  return (
    <>
      <StackedSheet
        open={!!customer}
        onOpenChange={(open) => !open && onClose()}
        title={shown?.name || shown?.external_id || ""}
        description={shown ? `${t(`bank.kyc.${shown.kyc_tier}`)} · ${t(`bank.customer.${shown.status}`)}` : undefined}
      >
        {error ? <Alert variant="danger">{error}</Alert> : null}
        {!accounts && !error ? <Skeleton variant="card" className="h-32" /> : null}
        {accounts?.length === 0 ? <p className="text-sm text-muted">{t("bank.office.no_accounts")}</p> : null}
        {!canManage && accounts && accounts.length > 0 ? <p className="text-xs text-muted">{t("bank.office.manage_hint")}</p> : null}
        <ul className="space-y-3">
          {accounts?.map((account, i) => {
            const anim = appear(i);
            const frozen = account.status === "frozen";
            const closed = account.status === "closed";
            return (
              <li key={account.id} className={cn("space-y-3 rounded-lg border border-line p-4", anim.className)} style={anim.style}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{account.name}</p>
                    <p className="truncate font-mono text-xs text-muted">{groupIban(account.iban)}</p>
                  </div>
                  <AccountStatusBadge status={account.status} />
                </div>
                <p className="tabular text-lg font-semibold text-foreground">
                  {money(account.balances?.ledger ?? account.balance, false, account.currency)}
                </p>
                {account.status_reason ? (
                  <p className="text-xs text-muted">{t("bank.office.status_reason", { reason: account.status_reason })}</p>
                ) : null}
                {!closed && canManage ? (
                  <Button
                    size="sm"
                    variant={frozen ? "outline" : "destructive"}
                    leadingIcon={frozen ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
                    onClick={() => setActing({ account, freeze: !frozen })}
                  >
                    {frozen ? t("bank.office.unfreeze") : t("bank.office.freeze")}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </StackedSheet>

      <ReasonSheet
        open={!!customer && !!acting}
        onOpenChange={(open) => !open && setActing(null)}
        title={acting?.freeze ? t("bank.office.freeze_title") : t("bank.office.unfreeze_title")}
        description={acting ? `${acting.account.name} · ${acting.account.account_number}` : undefined}
        label={t("bank.office.reason")}
        confirmLabel={acting?.freeze ? t("bank.office.freeze") : t("bank.office.unfreeze")}
        destructive={acting?.freeze}
        required
        onConfirm={change}
      >
        <p className="text-sm text-muted">{acting?.freeze ? t("bank.office.freeze_hint") : t("bank.office.unfreeze_hint")}</p>
      </ReasonSheet>
    </>
  );
}
