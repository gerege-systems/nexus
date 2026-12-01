"use client";

import { LineChart, type ChartSeries } from "@/components/ui/line-chart";

import { Figure, MonitorHead, MonitorNotice } from "@/portals/admin/monitor/parts";
import { useOverview } from "@/portals/admin/dwh/use-overview";
import type { DwhPoint } from "@/portals/admin/console/api";
import { formatNumber } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

const COLORS = ["var(--series-1)"];

/** The BI dashboard: the warehouse's totals, two lines and two rankings. */
export default function Dashboard() {
  const { t } = useI18n();
  const { overview, failure } = useOverview();
  const figure = (value?: number) => (overview ? formatNumber(value ?? 0) : "—");
  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.dwh.bi")} hint={t("cp.dwh.bi_hint")} />
      <MonitorNotice failure={failure} />
      {overview && overview.loads.length === 0 && (
        <p className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-foreground">{t("cp.dwh.never_loaded")}</p>
      )}
      <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-sm:grid-cols-1">
        <Figure label={t("cp.dwh.organisations")} value={figure(overview?.organisations)} />
        <Figure label={t("cp.dwh.active")} value={figure(overview?.active_organisations)} />
        <Figure label={t("cp.dwh.people")} value={figure(overview?.people)} />
        <Figure label={t("cp.dwh.events")} value={figure(overview?.events_30d)} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Line title={t("cp.dwh.activity")} points={overview?.activity} />
        <Line title={t("cp.dwh.new_people")} points={overview?.new_people} />
        <Ranking title={t("cp.dwh.busiest")} rows={overview?.busiest.map((row) => [row.name, row.value] as [string, number])} />
        <Ranking
          title={t("cp.dwh.usage_month")}
          rows={
            overview
              ? Object.entries(overview.usage_month).map(
                  ([metric, value]) => [t(`cp.metric.${metric}` as "cp.metric.storage_mb"), value] as [string, number],
                )
              : undefined
          }
        />
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-card p-5" aria-label={title}>
      <h2 className="text-[15px] font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Line({ title, points }: { title: string; points?: DwhPoint[] }) {
  const series: ChartSeries[] = points ? [{ name: title, data: points.map((point) => ({ x: point.day.slice(5), y: point.value })) }] : [];
  return (
    <Card title={title}>
      {/* Keyed by state: the chart measures its width once, on mount. */}
      <LineChart
        key={points ? "drawn" : "loading"}
        series={series}
        colors={COLORS}
        height={180}
        state={points ? undefined : "loading"}
        aria-label={title}
        showTableToggle
      />
    </Card>
  );
}

function Ranking({ title, rows }: { title: string; rows?: [string, number][] }) {
  const { t } = useI18n();
  return (
    <Card title={title}>
      {rows && rows.length === 0 && <p className="text-sm text-muted">{t("cp.dwh.no_rows")}</p>}
      <ol className="flex flex-col divide-y divide-line">
        {(rows ?? []).map(([label, value], rank) => (
          <li key={rank} className="flex items-baseline justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 truncate text-foreground">{label}</span>
            <b className="font-semibold text-foreground tabular-nums">{formatNumber(value)}</b>
          </li>
        ))}
      </ol>
    </Card>
  );
}
