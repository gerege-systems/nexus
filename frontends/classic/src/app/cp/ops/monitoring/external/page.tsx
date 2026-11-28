"use client";

import { ChartCard, MonitorHead, MonitorNotice, MonitorPage, asRatio, asSeconds, useRange, useSeries } from "@/portals/admin/monitor/parts";
import { useI18n } from "@/shared/i18n";

/** The external systems: one line per system, for errors and for p95. */
export default function ExternalPage() {
  return (
    <MonitorPage>
      <Board />
    </MonitorPage>
  );
}

function Board() {
  const { t } = useI18n();
  const [range, setRange] = useRange();
  const { answer, failure, pick } = useSeries(["external_error_rate", "external_p95"], range);
  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.section.external")} hint={t("cp.monitor.external_hint")} range={range} onRange={setRange} />
      <MonitorNotice failure={failure} monitoring={answer?.monitoring} />
      <div className="grid gap-5 xl:grid-cols-2">
        <ChartCard title={t("cp.stat.errors")} series={pick("external_error_rate")} range={range} format={asRatio} />
        <ChartCard title={t("cp.stat.p95")} series={pick("external_p95")} range={range} format={asSeconds} />
      </div>
    </div>
  );
}
