"use client";

import {
  ChartCard,
  MonitorHead,
  MonitorNotice,
  MonitorPage,
  asRate,
  asRatio,
  asSeconds,
  useRange,
  useSeries,
} from "@/portals/admin/monitor/parts";
import { useI18n } from "@/shared/i18n";

/** The API: requests by the answer they got, and how long they took. */
export default function APIPage() {
  return (
    <MonitorPage>
      <Board />
    </MonitorPage>
  );
}

function Board() {
  const { t } = useI18n();
  const [range, setRange] = useRange();
  const { answer, failure, pick } = useSeries(["requests_by_status", "rps", "error_rate", "p95"], range);
  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.monitor.api")} hint={t("cp.monitor.api_hint")} range={range} onRange={setRange} />
      <MonitorNotice failure={failure} monitoring={answer?.monitoring} />
      <ChartCard title={t("cp.monitor.by_status")} series={pick("requests_by_status")} range={range} format={asRate} />
      <div className="grid gap-5 lg:grid-cols-3">
        <ChartCard title={t("cp.stat.rps")} series={pick("rps")} range={range} format={asRate} />
        <ChartCard title={t("cp.stat.errors")} series={pick("error_rate")} range={range} format={asRatio} />
        <ChartCard title={t("cp.stat.p95")} series={pick("p95")} range={range} format={asSeconds} />
      </div>
    </div>
  );
}
