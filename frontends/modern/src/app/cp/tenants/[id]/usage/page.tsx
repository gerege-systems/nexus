"use client";

/**
 * What one organisation used.
 *
 * Ninety days, five metrics, and the limit each is measured against. The
 * numbers come from the nightly count in the database rather than from
 * Prometheus — no metric on this platform carries a tenant label, by a
 * decision made in the first phase and kept since — so what is charted here is
 * *acts recorded*, which is also the thing a bill should be based on.
 *
 * Two of the five are not sums, and the screen says so: people is a peak, and
 * storage is a reading. Adding up daily storage would produce a number that
 * grows for ever and means nothing.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import dynamic from "next/dynamic";

import { cp, type Usage, type UsageSeries } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

// Recharts is most of this screen's weight and none of the console's other
// screens need it, so it arrives with the chart rather than with the page.
const UsageChart = dynamic(() => import("./usage-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

export default function UsageScreen() {
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const [usage, setUsage] = useState<Usage | null>(null);
  const [failure, setFailure] = useState("");

  const load = useCallback(async () => {
    try {
      setUsage(await cp.usage(id));
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [id, t]);

  useEffect(() => {
    if (id) void load();
  }, [id, load]);

  if (failure) {
    return (
      <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
        {failure}
      </p>
    );
  }
  if (!usage) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted">
        <Spinner size="md" decorative />
        {t("base.message.loading")}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <Link href={`/cp/tenants/${id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="w-4 h-4" />
        {t("cp.action.back")}
      </Link>

      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-foreground">{t("cp.section.usage")}</h1>
          <p className="mt-1 text-sm text-muted">
            {usage.collected ? `${t("cp.field.counted")}: ${formatMoment(usage.collected)}` : t("cp.message.never_counted")}
          </p>
        </div>
        <a
          href={cp.usageCSVURL(id)}
          className="inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm hover:bg-surface-hover"
        >
          <Download className="w-4 h-4" />
          CSV
        </a>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {usage.series.map((series) => (
          <MetricCard key={series.metric} series={series} />
        ))}
      </div>
    </div>
  );
}

function MetricCard({ series }: { series: UsageSeries }) {
  const { t } = useI18n();
  const over = series.limit !== null && series.month_to_date >= series.limit;
  // Storage is a level over time and the rest are daily counts: a line for the
  // first, bars for the others, because a line implies a continuous quantity
  // and bars imply things that happened.
  const asLine = series.metric === "storage_mb";

  return (
    <Card padding="none" className="overflow-hidden">
      <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
        <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{metricName(series.metric, t)}</h2>
        {series.limit !== null ? (
          <Badge tone={over ? "danger" : "neutral"}>
            {series.month_to_date} / {series.limit}
            {series.enforced ? "" : ` · ${t("cp.state.not_enforced")}`}
          </Badge>
        ) : (
          <span className="text-xs text-muted">{series.total}</span>
        )}
      </CardHeader>
      <div className="p-4 h-48">
        {series.points.length === 0 ? (
          <p className="text-sm text-muted">{t("cp.message.no_usage")}</p>
        ) : (
          <UsageChart points={series.points} asLine={asLine} />
        )}
      </div>
    </Card>
  );
}

type Translate = ReturnType<typeof useI18n>["t"];

/** The dictionary's name for a metric, or its key for one added later. */
function metricName(metric: string, t: Translate): string {
  switch (metric) {
    case "active_users":
      return t("cp.metric.active_users");
    case "actions":
      return t("cp.metric.actions");
    case "ai_calls":
      return t("cp.metric.ai_calls");
    case "reports_sent":
      return t("cp.metric.reports_sent");
    case "storage_mb":
      return t("cp.metric.storage_mb");
    default:
      return metric;
  }
}
