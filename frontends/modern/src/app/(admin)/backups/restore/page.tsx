"use client";

import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

import { useAction } from "@/portals/admin/console/action";
import { useConsole } from "@/portals/admin/console/console";
import { RESTORE_TEST_DAYS, daysSince, useBackups } from "@/portals/admin/backups/use-backups";
import { Figure, MonitorHead, MonitorNotice } from "@/portals/admin/monitor/parts";
import { cp } from "@/portals/admin/console/api";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

/**
 * A backup nobody has restored is a hope, not a backup: when one was last
 * restored, the tests on record, and recording the one just done. Recording
 * is settings.write — the console's own rule (backend/internal/console/backups).
 */
export default function RestoreTests() {
  const { t } = useI18n();
  const { operator } = useConsole();
  const action = useAction();
  const { history, status, failure, reload } = useBackups();
  const tests = (history ?? []).filter((entry) => entry.kind === "restore_test");
  const days = daysSince(status?.last_restore_test_at);
  const mayRecord = operator.role === "superadmin" || operator.role === "operator";
  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <MonitorHead title={t("cp.backups_app.restore")} hint={t("cp.backups_app.restore_hint", { days: String(RESTORE_TEST_DAYS) })} />
        </div>
        {mayRecord && (
          <Button
            onClick={() =>
              action.run({
                title: t("cp.action.record_restore_test"),
                detail: t("cp.hint.restore_test"),
                perform: () => cp.recordRestoreTest(""),
                onDone: reload,
              })
            }
          >
            <ShieldCheck aria-hidden />
            {t("cp.action.record_restore_test")}
          </Button>
        )}
      </div>
      <MonitorNotice failure={failure} />
      <div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1">
        <Figure
          label={t("cp.field.last_restore_test")}
          note={t("cp.stat.threshold", { value: `${RESTORE_TEST_DAYS}d` })}
          bad={days === null || days > RESTORE_TEST_DAYS}
          value={days === null ? t("cp.state.never") : t("cp.backups_app.days_ago", { n: String(days) })}
        />
        <Figure label={t("cp.backups_app.tests_on_record")} value={history ? String(tests.length) : "—"} />
      </div>
      <section className="overflow-hidden rounded-2xl border border-line bg-card" aria-label={t("cp.backups_app.restore")}>
        {tests.map((entry) => (
          <div
            key={entry.id}
            className="grid grid-cols-[170px_minmax(0,1fr)_auto] items-center gap-3 border-t border-background-muted px-5 py-3 text-sm first:border-t-0 max-sm:grid-cols-1"
          >
            <span className="text-[13px] text-subtle tabular-nums">{formatMoment(entry.started_at)}</span>
            <span className="truncate text-foreground">{entry.detail || "—"}</span>
            <span className="truncate text-xs text-subtle">{entry.recorded_by}</span>
          </div>
        ))}
        {history && tests.length === 0 && <p className="m-0 px-5 py-8 text-center text-sm text-subtle">{t("cp.message.never_tested")}</p>}
      </section>
      {action.dialog}
    </div>
  );
}
