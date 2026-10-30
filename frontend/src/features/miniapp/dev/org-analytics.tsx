"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Alert, Card, EmptyState, Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@gerege-systems/ui";
import { ArrowLeft, ChartLine } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoney, formatNumber } from "@/shared/datetime";
import type { Environment } from "@/features/miniapp/api/miniapp";
import { miniappConsoleApi, type OrgAnalytics as OrgData } from "@/features/miniapp/api/miniapp-console";
import { PageHeader } from "@/shell/page-header";
import { MiniappState, appearing } from "../parts";
import { describeMiniappError } from "../form";
import { lastDays, paymentsCreated, paymentsPaid, sumStats, type DateRange } from "../analytics";
import { AnalyticsControls, StatTiles } from "./analytics-parts";
import { editorPath, useAppsBase } from "./dev-apps";

/**
 * Every app of this organisation over one range — the console's overview.
 * The module answers with each app's totals; the sums at the top are added
 * here, so "people" there is a sum of per-app counts, and says so.
 */
export function OrgAnalytics() {
  const { t } = useI18n();
  const base = useAppsBase();
  const [range, setRange] = useState<DateRange>(() => lastDays());
  const [environment, setEnvironment] = useState<Environment>("live");
  const [data, setData] = useState<OrgData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    try {
      const answer = await miniappConsoleApi.analytics({ ...range, environment });
      if (id !== request.current) return;
      setData(answer);
      setError(null);
    } catch (err) {
      if (id === request.current) setError(err);
    }
  }, [range, environment]);

  useEffect(() => {
    void load();
  }, [load]);

  const apps = useMemo(
    () => [...(data?.apps || [])].sort((a, b) => b.totals.launches - a.totals.launches || a.name.localeCompare(b.name)),
    [data],
  );
  const totals = useMemo(() => sumStats(apps.map((a) => a.totals)), [apps]);

  const header = (
    <div className="flex items-start gap-3">
      <Link
        href={base}
        aria-label={t("miniapp.editor.back")}
        className="motion-press mt-0.5 inline-grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <ArrowLeft className="size-4" aria-hidden />
      </Link>
      <div className="min-w-0 flex-1">
        <PageHeader
          icon={<ChartLine className="size-5" />}
          title={t("miniapp.analytics.org_title")}
          subtitle={t("miniapp.analytics.org_subtitle")}
        />
      </div>
    </div>
  );

  if (error && !data) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6">
        {header}
        <MiniappState error={error} onRetry={() => void load()} feature />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {header}
      <Card padding="lg" {...appearing(0)}>
        <AnalyticsControls range={range} environment={environment} onRange={setRange} onEnvironment={setEnvironment} />
        <p className="mt-3 text-xs text-muted">{t("miniapp.analytics.timezone_note")}</p>
      </Card>
      {error ? <Alert variant="danger">{describeMiniappError(error, t)}</Alert> : null}
      {!data ? (
        <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="card" className="h-48" />
        </div>
      ) : apps.length === 0 ? (
        <EmptyState
          className="rounded-xl border border-line bg-surface py-16"
          icon={<ChartLine />}
          title={t("miniapp.analytics.no_apps")}
        />
      ) : (
        <>
          <StatTiles totals={totals} summed />
          <Card padding="none" {...appearing(1)}>
            <Table containerClassName="rounded-none border-0">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("miniapp.review.app")}</TableHead>
                  <TableHead className="text-end">{t("miniapp.analytics.launches")}</TableHead>
                  <TableHead className="text-end">{t("miniapp.analytics.unique_persons")}</TableHead>
                  <TableHead className="text-end">{t("miniapp.analytics.consents")}</TableHead>
                  <TableHead className="text-end">{t("miniapp.analytics.payments_paid")}</TableHead>
                  <TableHead className="text-end">{t("miniapp.analytics.captured")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apps.map((app) => (
                  <TableRow key={app.app_id}>
                    <TableCell>
                      <Link
                        href={editorPath(base, app.app_id)}
                        className="font-medium text-foreground hover:underline focus-visible:underline"
                      >
                        {app.name}
                      </Link>
                      <span className="block font-mono text-xs text-muted">{app.slug}</span>
                    </TableCell>
                    <TableCell className="tabular text-end">{formatNumber(app.totals.launches)}</TableCell>
                    <TableCell className="tabular text-end">{formatNumber(app.totals.unique_persons)}</TableCell>
                    <TableCell className="tabular whitespace-nowrap text-end">
                      +{app.totals.consents_granted} / −{app.totals.consents_revoked}
                    </TableCell>
                    <TableCell className="tabular text-end">
                      {formatNumber(paymentsPaid(app.totals))}
                      <span className="text-muted"> / {formatNumber(paymentsCreated(app.totals))}</span>
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap text-end">{formatMoney(app.totals.captured_amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
