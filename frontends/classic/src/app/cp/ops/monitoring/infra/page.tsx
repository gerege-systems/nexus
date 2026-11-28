"use client";

import { ChartCard, MonitorHead, MonitorNotice, MonitorPage, asPercent, useRange, useSeries } from "@/portals/admin/monitor/parts";
import { useI18n } from "@/shared/i18n";

/** The machine under the platform: CPU, memory, disk and database connections. */
export default function InfraPage() {
  return (
    <MonitorPage>
      <Board />
    </MonitorPage>
  );
}

function Board() {
  const { t } = useI18n();
  const [range, setRange] = useRange();
  const { answer, failure, pick } = useSeries(["cpu", "memory", "disk", "postgres_connections"], range);
  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.section.infra")} hint={t("cp.monitor.infra_hint")} range={range} onRange={setRange} />
      <MonitorNotice failure={failure} monitoring={answer?.monitoring} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="CPU" series={pick("cpu")} range={range} format={asPercent} />
        <ChartCard title={t("cp.monitor.memory")} series={pick("memory")} range={range} format={asPercent} />
        <ChartCard title={t("cp.monitor.disk")} series={pick("disk")} range={range} format={asPercent} />
        <ChartCard title={t("cp.monitor.db_connections")} series={pick("postgres_connections")} range={range} format={asPercent} />
      </div>
    </div>
  );
}
