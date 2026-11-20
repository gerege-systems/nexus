"use client";

import { Badge } from "@gerege-systems/ui";

import { MonitorHead, MonitorNotice, useHealth } from "@/portals/admin/monitor/parts";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

/** What Alertmanager is firing now, the loud ones first. */
export default function AlertsPage() {
  const { t } = useI18n();
  const { health, failure } = useHealth();
  const alerts = [...(health?.alerts ?? [])].sort((a, b) => Number(a.silenced) - Number(b.silenced) || (a.severity === "page" ? -1 : 1));
  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.section.alerts")} hint={t("cp.monitor.alerts_hint")} />
      <MonitorNotice failure={failure} monitoring={health?.monitoring} />
      <section className="overflow-hidden rounded-2xl border border-line bg-card" aria-label={t("cp.section.alerts")}>
        {alerts.map((alert, index) => (
          <div
            key={`${alert.name}-${index}`}
            className="grid grid-cols-[minmax(0,1fr)_auto_160px] items-center gap-3 border-t border-background-muted px-5 py-3.5 first:border-t-0 max-sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <b className="truncate font-semibold text-foreground">{alert.name}</b>
              <span className="truncate text-xs text-subtle">{alert.summary}</span>
            </span>
            <span className="flex gap-1">
              <Badge tone={alert.severity === "page" ? "danger" : "warning"}>{alert.severity}</Badge>
              {alert.silenced && <Badge tone="neutral">{t("cp.state.silenced")}</Badge>}
            </span>
            <span className="text-[13px] text-subtle tabular-nums max-sm:hidden">{formatMoment(alert.starts_at)}</span>
          </div>
        ))}
        {health && alerts.length === 0 && <p className="m-0 px-5 py-8 text-center text-sm text-subtle">{t("cp.message.no_alerts")}</p>}
      </section>
    </div>
  );
}
