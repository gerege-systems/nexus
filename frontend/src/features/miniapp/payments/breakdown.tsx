"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, EmptyState, Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@gerege-systems/ui";
import { ChartPie, PackageOpen } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatNumber } from "@/shared/datetime";
import { miniappPaymentsApi, type AppBreakdown, type BreakdownRow, type Presentment } from "@/features/miniapp/api/miniapp-payments";
import type { Stats } from "@/features/miniapp/api/miniapp-console";
import { lastDays, paymentsCreated, paymentsPaid, type DateRange } from "../analytics";
import { appearing } from "../parts";
import { AppPicker, Money, PaymentsState, PresentmentLabel, RangeFields } from "./parts";
import type { ConsoleContext } from "./payments-console";

type Dimension = "presentment" | "terminals" | "sub_merchants";
const DIMENSIONS: readonly Dimension[] = ["presentment", "terminals", "sub_merchants"];

/** A row's payments as the analytics count them: created, and paid. */
const asStats = (row: BreakdownRow) => ({ payments: row.payments }) as Stats;

/**
 * One app's payments by where they were made (§4.1 «Статистик», 1.10.0's
 * `breakdown`): by presentment, by terminal, by sub-merchant — which machine
 * or which owner earns. Payments created in the range; captured is the gross
 * of the ones taken, refunded what went back. Only counts and sums: no
 * person is in any of it.
 */
export function Breakdown({ environment, apps }: ConsoleContext) {
  const { t } = useI18n();
  const [appId, setAppId] = useState(apps[0]?.id ?? "");
  const [range, setRange] = useState<DateRange>(() => lastDays());
  const [data, setData] = useState<AppBreakdown | null>(null);
  const [error, setError] = useState<unknown>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    if (!appId) return;
    const id = ++request.current;
    try {
      const answer = await miniappPaymentsApi.breakdown(appId, { ...range, environment });
      if (id !== request.current) return;
      setData(answer);
      setError(null);
    } catch (err) {
      if (id === request.current) setError(err);
    }
  }, [appId, range, environment]);

  useEffect(() => {
    setData(null);
    void load();
  }, [load]);

  if (apps.length === 0) {
    return (
      <EmptyState
        className="rounded-xl border border-line bg-surface py-16"
        icon={<ChartPie />}
        title={t("miniapp.payments.statements.no_apps")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="w-60">
          <AppPicker apps={apps} value={appId} onChange={setAppId} allowAll={false} />
        </div>
        <RangeFields range={range} onRange={setRange} />
        <p className="text-xs text-muted">{t("miniapp.payments.breakdown.note")}</p>
      </Card>

      {error && !data ? (
        <PaymentsState error={error} onRetry={() => void load()} />
      ) : !data ? (
        <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
          <Skeleton variant="card" className="h-40" />
          <Skeleton variant="card" className="h-40" />
        </div>
      ) : !data.breakdown ? (
        // An older module answers the app's numbers without a breakdown.
        <EmptyState
          className="rounded-xl border border-line bg-surface py-16"
          icon={<PackageOpen />}
          title={t("miniapp.state.unsupported_title")}
          description={t("miniapp.state.unsupported_body")}
        />
      ) : (
        DIMENSIONS.map((dimension, i) => {
          const rows = data.breakdown?.[dimension] ?? [];
          return (
            <Card key={dimension} padding="none" {...appearing(i + 1)}>
              <div className="border-b border-line px-4 py-3">
                <h2 className="text-sm font-semibold text-foreground">{t(`miniapp.payments.breakdown.${dimension}`)}</h2>
              </div>
              {rows.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted">{t("miniapp.payments.breakdown.empty")}</p>
              ) : (
                <Table containerClassName="rounded-none border-0">
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t(`miniapp.payments.breakdown.col_${dimension}`)}</TableHead>
                      <TableHead align="right">{t("miniapp.payments.breakdown.col_paid")}</TableHead>
                      <TableHead align="right">{t("miniapp.payments.breakdown.col_captured")}</TableHead>
                      <TableHead align="right">{t("miniapp.payments.breakdown.col_refunded")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.key || "none"}>
                        <TableCell>
                          {dimension === "presentment" ? (
                            <PresentmentLabel presentment={row.key as Presentment} />
                          ) : row.key ? (
                            <>
                              <span className="block text-sm text-foreground">{row.label || row.code || row.key}</span>
                              {row.code ? <span className="block font-mono text-xs text-muted">{row.code}</span> : null}
                            </>
                          ) : (
                            <span className="text-muted">{t(`miniapp.payments.breakdown.none_${dimension}`)}</span>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          {formatNumber(paymentsPaid(asStats(row)))}
                          <span className="text-muted"> / {formatNumber(paymentsCreated(asStats(row)))}</span>
                        </TableCell>
                        <TableCell align="right">
                          <Money amount={row.captured_amount} />
                        </TableCell>
                        <TableCell align="right">
                          {row.refunded_amount ? (
                            <Money amount={row.refunded_amount} className="text-muted" />
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          );
        })
      )}
    </div>
  );
}
