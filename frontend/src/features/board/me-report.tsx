"use client";

/**
 * «Миний тайлан» (/board/report): what the person did in their own space — counts by period and
 * by month, the latest actions, all as a file — laid out with the report kit (./report). No app's
 * business: the platform's own audit trail of the person.
 */

import React, { useEffect, useState } from "react";
import { FileText } from "lucide-react";

import { auditAction } from "@/features/console/audit-action";
import { relativeDate } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { BoardFrame, useAsks } from "./frame";
import { DashMenu } from "./dash-menu";
import { WithMenu } from "./side-menu";
import { Kpi, Kpis, MonthBars, Panel, PanelRow, Panels, ReportButton, ReportHead, Summary, saveCsv } from "./report";

type Dashboard = Awaited<ReturnType<typeof api.profileDashboard>>;
type Span = "month" | "quarter" | "half";
const MONTHS: Record<Span, number> = { month: 1, quarter: 3, half: 6 };

export function MeReport() {
  const { t, locale } = useI18n();
  const asks = useAsks();
  const [data, setData] = useState<Dashboard | null>(null);
  const [span, setSpan] = useState<Span>("quarter");
  const [csvFailed, setCsvFailed] = useState(false);
  useEffect(() => {
    api.profileDashboard().then(setData, () => {});
  }, []);

  const byMonth = data?.actions_by_month ?? [];
  const n = MONTHS[span];
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const done = data ? sum(byMonth.slice(-n)) : null;
  const delta = byMonth.length >= 2 * n ? (done ?? 0) - sum(byMonth.slice(-2 * n, -n)) : undefined;
  const activity = data?.activity ?? [];
  const csv = () => {
    setCsvFailed(false);
    saveCsv(`my-activity-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["created_at", "action", "target_type", "target_id"],
      ...activity.map((a) => [a.created_at, a.action, a.target_type, a.target_id]),
    ]).catch(() => setCsvFailed(true));
  };

  return (
    <BoardFrame side="me" me="" waiting={asks?.length ?? 0}>
      <WithMenu menu={<DashMenu side="me" current="report" />}>
        <ReportHead
          title={t("board.report.title")}
          sub={t("board.report.sub")}
          spans={[
            ["month", t("board.overview.month")],
            ["quarter", t("board.overview.quarter")],
            ["half", t("board.overview.half")],
          ]}
          span={span}
          onSpan={setSpan}
          action={
            <ReportButton onClick={csv} disabled={!activity.length}>
              {t("board.overview.csv")}
            </ReportButton>
          }
        />

        <Kpis>
          <Kpi label={t("board.me.actions")} value={done} delta={delta} note={t(`board.overview.in_${span}`)} />
          <Kpi label={t("board.org.week")} value={data?.actions_last_7_days ?? null} />
          <Kpi label={t("board.overview.waiting")} value={asks ? asks.length : null} note={t("board.report.waiting_note")} />
          <Kpi
            label={t("board.report.last_login")}
            value={data ? (data.last_login_at ? relativeDate(data.last_login_at, "", locale) : "—") : null}
          />
        </Kpis>

        <Panels>
          <Panel title={t("board.overview.by_month")}>
            <MonthBars counts={byMonth} label={(m) => t("board.overview.month_n", { n: m.getMonth() + 1 })} />
          </Panel>
          <Panel title={t("board.overview.recent")} empty={t("board.overview.no_activity")}>
            {activity.slice(0, 5).map((a) => (
              <PanelRow
                key={a.id}
                title={auditAction(a.action, t)}
                end={<small className="shrink-0 text-[12px] text-subtle">{relativeDate(a.created_at, "", locale)}</small>}
              />
            ))}
          </Panel>
        </Panels>

        <Summary
          icon={<FileText aria-hidden />}
          title={t("board.me.log")}
          text={t("board.me.log_text")}
          action={
            <ReportButton onClick={csv} disabled={!activity.length}>
              {t("board.overview.csv")}
            </ReportButton>
          }
        />
        {csvFailed ? (
          <p role="alert" className="text-[13px] text-danger">
            {t("base.message.error")}
          </p>
        ) : null}
      </WithMenu>
    </BoardFrame>
  );
}
