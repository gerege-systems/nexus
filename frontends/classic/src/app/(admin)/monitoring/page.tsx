"use client";

import {
  ChartCard,
  Figure,
  MonitorHead,
  MonitorNotice,
  MonitorPage,
  asRate,
  asRatio,
  asSeconds,
  asPercent,
  useHealth,
  useRange,
  useSeries,
} from "@/portals/admin/monitor/parts";
import { useI18n } from "@/shared/i18n";

/** The overview: the four numbers now, and the same over the window. */
export default function Overview() {
  return (
    <MonitorPage>
      <Board />
    </MonitorPage>
  );
}

function Board() {
  const { t } = useI18n();
  const [range, setRange] = useRange();
  const { health, failure: healthFailure } = useHealth();
  const { answer, failure, pick } = useSeries(["rps", "error_rate", "p95", "cpu", "memory"], range);
  const api = health?.api;
  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.monitor.overview")} hint={t("cp.monitor.overview_hint")} range={range} onRange={setRange} />
      <MonitorNotice failure={failure || healthFailure} monitoring={answer?.monitoring} />
      <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-sm:grid-cols-1">
        <Figure label={t("cp.stat.rps")} value={api?.read ? asRate(api.requests_per_second) : "—"} />
        <Figure
          label={t("cp.stat.errors")}
          note={t("cp.stat.threshold", { value: "1%" })}
          bad={!!api && api.error_rate > 0.01}
          value={api?.read ? asRatio(api.error_rate) : "—"}
        />
        <Figure label={t("cp.stat.p95")} value={api?.read ? asSeconds(api.p95_seconds) : "—"} />
        <Figure
          label={t("cp.stat.alerts")}
          note="Alertmanager"
          bad={!!health?.alerts.length}
          value={health ? String(health.alerts.length) : "—"}
        />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title={t("cp.stat.rps")} series={pick("rps")} range={range} format={asRate} />
        <ChartCard title={t("cp.stat.errors")} series={pick("error_rate")} range={range} format={asRatio} />
        <ChartCard title={t("cp.stat.p95")} series={pick("p95")} range={range} format={asSeconds} />
        <ChartCard title="CPU" series={pick("cpu")} range={range} format={asPercent} />
        <ChartCard title={t("cp.monitor.memory")} series={pick("memory")} range={range} format={asPercent} className="lg:col-span-2" />
      </div>
    </div>
  );
}
