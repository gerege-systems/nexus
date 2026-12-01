"use client";

/**
 * Which scheduled report is the one that is broken — the second half of
 * «Ажил ба хуваарь» (app/cp/ops/jobs), under the background jobs.
 *
 * The front page counts them: how many have never run, how many failed. A
 * count says something is wrong without saying which, and the next question is
 * always "whose, and what did it say". The ones in trouble sort first, because
 * an operator opening this screen is looking for exactly them.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import { cp, type ReportSchedule } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

export default function ScheduledReports() {
  const { t } = useI18n();
  const [schedules, setSchedules] = useState<ReportSchedule[]>([]);
  const [failure, setFailure] = useState("");
  // Until the first answer, an empty list is not yet a claim that nothing exists.
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      setSchedules((await cp.reportSchedules()).schedules);
      setLoaded(true);
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const failing = schedules.filter((item) => item.active && item.last_status === "FAILED").length;
  const never = schedules.filter((item) => item.active && !item.last_run_at).length;

  return (
    <section id="schedules" aria-label={t("cp.section.schedules")} className="space-y-4">
      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {failure}
        </p>
      )}

      {(failing > 0 || never > 0) && (
        <p className="text-sm rounded-lg bg-warning-soft border border-warning-border text-warning px-4 py-3">
          {t("cp.message.schedules_trouble", { failing: String(failing), never: String(never) })}
        </p>
      )}

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.schedules")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.organisation")}</TableHead>
              <TableHead>{t("cp.field.report")}</TableHead>
              <TableHead>{t("cp.field.cron")}</TableHead>
              <TableHead>{t("cp.field.recipients")}</TableHead>
              <TableHead>{t("cp.field.last_run")}</TableHead>
              <TableHead>{t("cp.field.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {schedules.map((schedule, index) => (
              <TableRow key={index}>
                <TableCell>
                  <Link href={`/cp/tenants/${schedule.tenant_id}`} className="font-medium text-accent hover:underline">
                    {schedule.tenant_name || t("cp.state.deleted")}
                  </Link>
                </TableCell>
                <TableCell>
                  <span className="min-w-0">
                    <strong className="text-foreground">{schedule.name || schedule.report_key}</strong>
                    <span className="block text-xs text-muted font-mono">
                      {schedule.report_key} · {schedule.format}
                    </span>
                  </span>
                </TableCell>
                <TableCell>
                  <span className="font-mono text-xs">{schedule.cron}</span>
                </TableCell>
                <TableCell>
                  <span className="text-xs text-muted">{schedule.recipients.join(", ") || "—"}</span>
                </TableCell>
                <TableCell>
                  {formatMoment(schedule.last_run_at) || <span className="text-xs text-muted">{t("cp.state.never")}</span>}
                </TableCell>
                <TableCell>
                  <Badge
                    tone={
                      !schedule.active
                        ? "neutral"
                        : !schedule.last_run_at
                          ? "warning"
                          : schedule.last_status === "FAILED"
                            ? "danger"
                            : "success"
                    }
                  >
                    {!schedule.active
                      ? t("cp.state.off")
                      : !schedule.last_run_at
                        ? t("cp.state.never")
                        : schedule.last_status === "FAILED"
                          ? schedule.last_error || t("cp.state.failing")
                          : t("cp.state.normal")}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            {!loaded && !failure && (
              <TableRow>
                <TableCell colSpan={6}>
                  <div role="status" aria-busy="true" className="space-y-3 py-2">
                    <span className="sr-only">{t("base.message.loading")}</span>
                    <Skeleton className="h-4" />
                    <Skeleton className="h-4" />
                    <Skeleton className="h-4" />
                  </div>
                </TableCell>
              </TableRow>
            )}
            {loaded && schedules.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-foreground-muted">
                  {t("cp.message.no_schedules")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </section>
  );
}
