"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { BACKUP_HOURS, RESTORE_TEST_DAYS, asMB, daysSince, hoursSince, useBackups } from "@/portals/admin/backups/use-backups";
import { ChartCard, Figure, MonitorHead, MonitorNotice } from "@/portals/admin/monitor/parts";
import type { Series } from "@/portals/admin/console/api";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

/**
 * The verdict first — is there a recent backup, and has one been restored —
 * then the figures, and the size of each night's backup over time.
 */
export default function BackupsOverview() {
  const { t } = useI18n();
  const { history, status, failure } = useBackups();
  const backups = (history ?? []).filter((entry) => entry.kind === "backup");
  const month = backups.filter((entry) => (daysSince(entry.started_at) ?? 99) < 30);
  const failed = month.filter((entry) => !entry.ok).length;
  const age = hoursSince(status?.last_backup_at);
  const restoreDays = daysSince(status?.last_restore_test_at);
  const fresh = age !== null && age <= BACKUP_HOURS && !!status?.last_ok;
  const tested = restoreDays !== null && restoreDays <= RESTORE_TEST_DAYS;
  const well = fresh && tested && failed === 0;

  // The size of each backup, oldest first, as a series the chart card draws.
  const sizes: Series = {
    name: "disk",
    measured: backups.some((entry) => entry.size_mb > 0),
    lines: [
      {
        label: "",
        points: backups
          .filter((entry) => entry.size_mb > 0)
          .map((entry) => [new Date(entry.started_at).getTime() / 1000, entry.size_mb] as [number, number])
          .reverse(),
      },
    ],
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.backups_app.overview")} hint={t("cp.hint.backups")} />
      <MonitorNotice failure={failure} />
      {status && (!status.read || !status.configured) && (
        <p className="rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning">
          {t(status.read ? "cp.message.no_backups_configured" : "cp.message.backups_unread")}
        </p>
      )}
      {status && (
        <section
          className="flex flex-wrap items-center gap-5 rounded-2xl border border-line bg-card px-6 py-5"
          aria-label={t("cp.backups_app.overview")}
        >
          <span
            aria-hidden
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-[14px] [&_svg]:size-6",
              well ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
            )}
          >
            {well ? <CheckCircle2 /> : <AlertTriangle />}
          </span>
          <div className="min-w-0">
            <h2 className="m-0 text-[22px] font-bold tracking-[-0.02em] text-foreground">
              {t(well ? "cp.backups_app.well" : "cp.backups_app.attention")}
            </h2>
            <p className="mt-1 text-[13px] text-subtle">
              {[
                fresh ? t("cp.backups_app.fresh") : t("cp.backups_app.stale", { hours: String(BACKUP_HOURS) }),
                tested ? t("cp.backups_app.tested") : t("cp.backups_app.untested", { days: String(RESTORE_TEST_DAYS) }),
                failed ? t("cp.backups_app.failed", { n: String(failed) }) : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </section>
      )}
      <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-sm:grid-cols-1">
        <Figure
          label={t("cp.field.last_backup")}
          note={status?.last_backup_at ? formatMoment(status.last_backup_at) : undefined}
          bad={!fresh && !!status}
          value={
            age === null ? "—" : age < 1 ? t("cp.backups_app.just_now") : t("cp.backups_app.hours_ago", { n: String(Math.floor(age)) })
          }
        />
        <Figure label={t("cp.field.size")} value={status?.last_size_mb ? asMB(status.last_size_mb) : "—"} />
        <Figure
          label={t("cp.field.last_restore_test")}
          note={t("cp.stat.threshold", { value: `${RESTORE_TEST_DAYS}d` })}
          bad={!tested && !!status}
          value={restoreDays === null ? t("cp.state.never") : t("cp.backups_app.days_ago", { n: String(restoreDays) })}
        />
        <Figure label={t("cp.backups_app.month")} bad={failed > 0} value={history ? `${month.length - failed}/${month.length}` : "—"} />
      </div>
      <ChartCard title={t("cp.backups_app.size_over_time")} series={history ? sizes : undefined} range="7d" format={asMB} />
    </div>
  );
}
