"use client";

/**
 * «Тойм» (/board/org/overview): the organisation in platform terms only — its people, its apps,
 * what was done in it and what waits — laid out with the report kit (./report). No app's
 * business is read here; an app that wants a report builds its own from the same kit.
 */

import React, { useEffect, useMemo, useState } from "react";
import { cn } from "@gerege-systems/ui";
import { ChartColumn, FileBarChart, FileText } from "lucide-react";

import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { OrgFrame } from "./org";
import { MONTHS, type Dashboard, type Span } from "./pulse";
import { SideMenu, WithMenu } from "./side-menu";
import { MonthBars, Panel, PanelRow, Panels, ReportButton, ReportHead, Summary, monthStart, saveCsv } from "./report";

export function OverviewBoard() {
  return <OrgFrame current="overview">{({ name, atHome }) => (atHome ? null : <Overview name={name} />)}</OrgFrame>;
}

function Overview({ name }: { name: string }) {
  const { t } = useI18n();
  const [data, setData] = useState<Dashboard | null>(null);
  const [span, setSpan] = useState<Span>("quarter");
  useEffect(() => {
    api.getOrganisationDashboard().then(setData, () => {});
  }, []);

  const byMonth = useMemo(() => data?.actions_by_month ?? [], [data]);
  const activity = data?.can_read_activity ? data.activity : [];
  // The period chosen against the one before it: their totals, its monthly mean, its busiest month.
  const n = MONTHS[span];
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const period = byMonth.slice(-n);
  const thisPeriod = sum(period);
  // The six months reach back one period for a month or a quarter; a half year has none before it.
  const lastPeriod = byMonth.length >= 2 * n ? sum(byMonth.slice(-2 * n, -n)) : null;
  const change = lastPeriod ? Math.round(((thisPeriod - lastPeriod) / lastPeriod) * 100) : null;
  const average = period.length ? thisPeriod / period.length : 0;
  const top = period.length ? period.indexOf(Math.max(...period)) : -1;
  const busiest = { n: top >= 0 ? period[top] : 0, month: top >= 0 ? monthStart(period.length - 1 - top).getMonth() + 1 : 0 };

  const csv = () =>
    saveCsv(`activity-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["created_at", "user", "action", "target_type", "target_id"],
      ...activity.map((a) => [a.created_at, a.user, a.action, a.target_type, a.target_id]),
    ]);

  return (
    <WithMenu menu={<OrgReportMenu current="overview" />}>
      <ReportHead
        title={t("board.overview.title")}
        sub={t("board.overview.sub", { name })}
        spans={[
          ["month", t("board.overview.month")],
          ["quarter", t("board.overview.quarter")],
          ["half", t("board.overview.half")],
        ]}
        span={span}
        onSpan={setSpan}
      />

      <Panels>
        <Panel title={t("board.overview.by_month")}>
          <MonthBars counts={byMonth} label={(m) => t("board.overview.month_n", { n: m.getMonth() + 1 })} />
        </Panel>
        <Panel title={t("board.overview.compare")} note={t(`board.overview.in_${span}`)}>
          {data
            ? (
                [
                  ["board.overview.this_period", String(thisPeriod), change],
                  ["board.overview.last_period", lastPeriod === null ? "—" : String(lastPeriod), null],
                  ["board.overview.average", average.toFixed(average < 10 ? 1 : 0), null],
                  ["board.overview.busiest", busiest.n ? t("board.overview.busiest_value", { m: busiest.month, n: busiest.n }) : "—", null],
                ] as const
              ).map(([label, value, delta]) => (
                <PanelRow
                  key={label}
                  title={t(label)}
                  end={
                    <span className="flex items-baseline gap-2">
                      {delta !== null ? (
                        <em className={cn("text-[12.5px] font-bold not-italic", delta >= 0 ? "text-success" : "text-danger")}>
                          {delta >= 0 ? "↑" : "↓"} {Math.abs(delta)}%
                        </em>
                      ) : null}
                      <b className="text-[17px] font-extrabold">{value}</b>
                    </span>
                  }
                />
              ))
            : null}
        </Panel>
      </Panels>

      <Summary
        icon={<FileText aria-hidden />}
        title={t("board.overview.log")}
        text={t(data?.can_read_activity ? "board.overview.log_text" : "board.overview.admin_only")}
        action={
          <ReportButton onClick={csv} disabled={!activity.length}>
            {t("board.overview.csv")}
          </ReportButton>
        }
      />
    </WithMenu>
  );
}

/** The organisation's «Тайлан» menu: the board's overview, and the apps' reports (the core's /reports). */
export function OrgReportMenu({ current }: { current: "overview" | "reports" }) {
  const { t } = useI18n();
  return (
    <SideMenu
      label={t("board.report")}
      note={t("board.report.note")}
      current={current}
      items={[
        { key: "overview", href: "/board/org/overview", icon: <ChartColumn />, label: t("board.org.overview") },
        { key: "reports", href: "/reports", icon: <FileBarChart />, label: t("board.report.reports") },
      ]}
    />
  );
}
