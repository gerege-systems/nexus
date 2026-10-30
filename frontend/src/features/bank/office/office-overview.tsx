"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Badge, Card, IconButton, Skeleton, cn } from "@gerege-systems/ui";
import { BarChart3, Coins, Hand, Landmark, Lock, RefreshCw, ShieldAlert, Users } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoment, formatNumber } from "@/shared/datetime";
import { bankApi, type BankingSummary } from "@/features/bank/api";
import { PageHeader } from "@/shell/page-header";
import { appear } from "@/shared/motion";
import { IconChip } from "../parts";
import { money } from "../format";
import { OfficeState } from "./office-state";

/**
 * The bank at a glance: how many accounts and of what kind, what is frozen or
 * held, what is waiting for AML review, the ledger's control balances, and how
 * the last end-of-day run went.
 */
export function OfficeOverview() {
  const { t } = useI18n();
  const [summary, setSummary] = useState<BankingSummary | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSummary(await bankApi.officeSummary());
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const header = (
    <PageHeader
      icon={<BarChart3 className="size-5" />}
      title={t("bank.office.overview_title")}
      subtitle={t("bank.office.overview_subtitle")}
      actions={
        summary ? (
          <IconButton
            variant="ghost"
            aria-label={t("bank.action.refresh")}
            icon={<RefreshCw aria-hidden className={loading ? "animate-spin" : undefined} />}
            onClick={() => void load()}
          />
        ) : undefined
      }
    />
  );

  if (error && !summary) {
    return (
      <div className="space-y-6">
        {header}
        <OfficeState error={error} onRetry={() => void load()} />
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="space-y-6" role="status" aria-label={t("base.message.loading")}>
        {header}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} variant="card" className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  const ownership = Object.entries(summary.accounts_by_ownership || {}).sort((a, b) => b[1] - a[1]);
  const ownershipTotal = ownership.reduce((sum, [, count]) => sum + count, 0);
  const eod = summary.last_eod;

  return (
    <div className="space-y-6">
      {header}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure index={0} icon={<Users />} label={t("bank.office.accounts_total")} value={formatNumber(summary.accounts_total)} />
        <Figure
          index={1}
          icon={<Lock />}
          label={t("bank.office.frozen")}
          value={formatNumber(summary.frozen_accounts)}
          href="/apps/bank/customers"
          tone={summary.frozen_accounts > 0 ? "warning" : undefined}
        />
        <Figure
          index={2}
          icon={<Hand />}
          label={t("bank.office.holds")}
          value={formatNumber(summary.active_holds)}
          detail={money(summary.active_holds_amount)}
        />
        <Figure
          index={3}
          icon={<ShieldAlert />}
          label={t("bank.office.open_aml")}
          value={formatNumber(summary.open_aml_flags)}
          href="/apps/bank/aml"
          tone={summary.open_aml_flags > 0 ? "danger" : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card padding="lg" className={cn("space-y-4 lg:col-span-2", appear(4).className)} style={appear(4).style}>
          <div className="flex items-center gap-3">
            <IconChip>
              <Coins />
            </IconChip>
            <h2 className="text-sm font-semibold text-foreground">{t("bank.office.balances")}</h2>
          </div>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <Balance label={t("bank.office.customer_deposits")} code="2100 + 2200" value={summary.customer_deposits} />
            <Balance label={t("bank.office.settlement")} code="1000" value={summary.settlement} />
            <Balance label={t("bank.office.wire_clearing")} code="1010" value={summary.wire_clearing} />
            <Balance label={t("bank.office.receivable")} code="1320" value={summary.customer_receivable} />
            <Balance label={t("bank.office.suspense")} code="2900" value={summary.suspense} />
          </dl>
        </Card>

        <Card padding="lg" className={cn("space-y-4", appear(5).className)} style={appear(5).style}>
          <div className="flex items-center gap-3">
            <IconChip>
              <Landmark />
            </IconChip>
            <h2 className="text-sm font-semibold text-foreground">{t("bank.office.by_ownership")}</h2>
          </div>
          {ownership.length === 0 ? (
            <p className="text-sm text-muted">{t("bank.office.no_accounts")}</p>
          ) : (
            <ul className="space-y-3">
              {ownership.map(([kind, count], i) => (
                <li key={kind} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-foreground">{t(`bank.ownership.${kind}`)}</span>
                    <span className="tabular text-muted">{formatNumber(count)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="motion-bar-x h-full rounded-full bg-accent"
                      style={{ width: `${ownershipTotal ? (count / ownershipTotal) * 100 : 0}%`, ["--motion-index" as string]: i }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line pt-4">
            <p className="text-xs font-medium text-muted">{t("bank.office.last_eod")}</p>
            {eod ? (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-foreground">{eod.business_date}</span>
                <Badge variant="subtle" tone={eod.status === "completed" ? "success" : eod.status === "alert" ? "danger" : "info"}>
                  {t(`bank.eod.${eod.status}`)}
                </Badge>
                {eod.finished_at ? <span className="text-xs text-muted">{formatMoment(eod.finished_at)}</span> : null}
              </div>
            ) : (
              <p className="mt-1 text-sm text-muted">{t("bank.office.no_eod")}</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Figure({
  index,
  icon,
  label,
  value,
  detail,
  href,
  tone,
}: {
  index: number;
  icon: ReactNode;
  label: string;
  value: string;
  detail?: string;
  href?: string;
  tone?: "warning" | "danger";
}) {
  const anim = appear(index);
  const body = (
    <>
      <div className="flex items-center gap-3">
        <IconChip tone={tone ? "accent" : "muted"}>{icon}</IconChip>
        <span className="text-sm font-medium text-foreground">{label}</span>
      </div>
      <p
        className={cn(
          "tabular text-3xl font-semibold tracking-tight",
          tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "text-foreground",
        )}
      >
        {value}
      </p>
      {detail ? <p className="tabular text-xs text-muted">{detail}</p> : null}
    </>
  );
  if (href) {
    return (
      <Card
        asChild
        padding="lg"
        variant="interactive"
        className={cn("motion-press flex flex-col gap-3", anim.className)}
        style={anim.style}
      >
        <Link href={href}>{body}</Link>
      </Card>
    );
  }
  return (
    <Card padding="lg" className={cn("flex flex-col gap-3", anim.className)} style={anim.style}>
      {body}
    </Card>
  );
}

function Balance({ label, code, value }: { label: string; code: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
      <dt className="text-sm text-muted">
        {label} <span className="font-mono text-xs opacity-70">{code}</span>
      </dt>
      <dd className={cn("tabular text-sm font-semibold", value < 0 ? "text-danger" : "text-foreground")}>{money(value)}</dd>
    </div>
  );
}
