"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import { asMB, duration, useBackups } from "@/portals/admin/backups/use-backups";
import { MonitorHead, MonitorNotice } from "@/portals/admin/monitor/parts";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

const KINDS = ["", "backup", "restore_test"] as const;

/** Every run, newest first: when, what, how long, how big, and whether it worked. */
export default function BackupHistory() {
  const { t } = useI18n();
  const { history, failure } = useBackups();
  const [kind, setKind] = useState<(typeof KINDS)[number]>("");
  const rows = (history ?? []).filter((entry) => !kind || entry.kind === kind);
  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.section.history")} hint={t("cp.backups_app.history_hint")} />
      <MonitorNotice failure={failure} />
      <div role="group" aria-label={t("cp.field.kind")} className="flex w-max gap-1 rounded-full border border-line bg-surface p-1">
        {KINDS.map((value) => (
          <button
            key={value || "all"}
            type="button"
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
            className={cn(
              "h-8 rounded-full px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
              kind === value
                ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                : "font-semibold text-muted hover:bg-background-muted",
            )}
          >
            {value ? t(`cp.kind.${value}`) : t("base.label.all")}
          </button>
        ))}
      </div>
      <section className="overflow-hidden rounded-2xl border border-line bg-card" aria-label={t("cp.section.history")}>
        <div className="grid min-h-[34px] grid-cols-[150px_180px_90px_100px_90px_minmax(0,1fr)] items-center gap-3 bg-background-subtle px-5 text-[11px] font-bold tracking-[0.05em] text-foreground-subtle uppercase max-md:hidden">
          <span>{t("cp.field.when")}</span>
          <span>{t("cp.field.kind")}</span>
          <span>{t("cp.backups_app.took")}</span>
          <span>{t("cp.field.size")}</span>
          <span>{t("cp.field.status")}</span>
          <span>{t("cp.field.detail")}</span>
        </div>
        {rows.map((entry) => (
          <div
            key={entry.id}
            className="grid min-h-12 grid-cols-[150px_180px_90px_100px_90px_minmax(0,1fr)] items-center gap-3 border-t border-background-muted px-5 py-2 text-sm max-md:grid-cols-2"
          >
            <span className="text-[13px] text-subtle tabular-nums">{formatMoment(entry.started_at)}</span>
            <span>
              <Badge tone={entry.kind === "backup" ? "neutral" : "accent"}>
                {t(entry.kind === "backup" ? "cp.kind.backup" : "cp.kind.restore_test")}
              </Badge>
            </span>
            <span className="text-[13px] text-foreground-muted tabular-nums">{duration(entry) ?? "—"}</span>
            <span className="text-[13px] text-foreground-muted tabular-nums">{entry.size_mb ? asMB(entry.size_mb) : "—"}</span>
            <span>
              <Badge tone={entry.ok ? "success" : "danger"}>{entry.ok ? t("cp.state.normal") : t("cp.state.failing")}</Badge>
            </span>
            <span className="truncate text-xs text-subtle">{[entry.detail, entry.recorded_by].filter(Boolean).join(" · ") || "—"}</span>
          </div>
        ))}
        {history && rows.length === 0 && <p className="m-0 px-5 py-8 text-center text-sm text-subtle">{t("cp.message.no_backups")}</p>}
      </section>
    </div>
  );
}
