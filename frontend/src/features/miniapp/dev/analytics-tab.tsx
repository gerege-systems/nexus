"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Card, EmptyState, Skeleton } from "@gerege-systems/ui";
import { ChartLine } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import type { DevApp, Environment } from "@/features/miniapp/api/miniapp";
import { miniappConsoleApi, type AppAnalytics } from "@/features/miniapp/api/miniapp-console";
import { MiniappState, appearing } from "../parts";
import { describeMiniappError } from "../form";
import { hasActivity, lastDays, type DateRange } from "../analytics";
import { AnalyticsControls, DailyChart, DailyTable, StatTiles } from "./analytics-parts";

/**
 * One app's numbers over an Ulaanbaatar date range: how often it was opened
 * and by how many people, who connected and disconnected, and what it was
 * paid. Live counts the public; test counts the developer's own launches and
 * test payments. Only counts leave the module — never a person.
 */
export function AnalyticsTab({ app }: { app: DevApp }) {
  const { t } = useI18n();
  const [range, setRange] = useState<DateRange>(() => lastDays());
  const [environment, setEnvironment] = useState<Environment>(app.review_status === "approved" ? "live" : "test");
  const [data, setData] = useState<AppAnalytics | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    try {
      const answer = await miniappConsoleApi.appAnalytics(app.id, { ...range, environment });
      if (id !== request.current) return;
      setData(answer);
      setError(null);
    } catch (err) {
      if (id === request.current) setError(err);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [app.id, range, environment]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error && !data) return <MiniappState error={error} onRetry={() => void load()} feature />;

  return (
    <div className="space-y-4" aria-busy={loading}>
      <Card padding="lg" {...appearing(0)}>
        <AnalyticsControls range={range} environment={environment} onRange={setRange} onEnvironment={setEnvironment} />
        <p className="mt-3 text-xs text-muted">{t("miniapp.analytics.timezone_note")}</p>
      </Card>
      {error ? <Alert variant="danger">{describeMiniappError(error, t)}</Alert> : null}
      {!data ? (
        <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="card" className="h-60" />
        </div>
      ) : (
        <>
          <StatTiles totals={data.totals} />
          {hasActivity(data.totals) ? (
            <>
              <Card padding="lg" {...appearing(1)}>
                <DailyChart days={data.days} />
              </Card>
              <Card padding="none" {...appearing(2)}>
                <h2 className="border-b border-line px-4 py-3 text-sm font-semibold text-foreground">{t("miniapp.analytics.daily")}</h2>
                <DailyTable days={data.days} />
              </Card>
            </>
          ) : (
            <EmptyState
              className="rounded-xl border border-line bg-surface py-12"
              icon={<ChartLine />}
              title={t("miniapp.analytics.empty")}
              description={t(environment === "test" ? "miniapp.analytics.empty_test" : "miniapp.analytics.empty_live")}
            />
          )}
        </>
      )}
    </div>
  );
}
