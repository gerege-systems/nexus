"use client";

/**
 * «Тойм» (/board/org/overview): the organisation in platform terms only — its people, its apps,
 * what was done in it and what waits — laid out with the report kit (./report). No app's
 * business is read here; an app that wants a report builds its own from the same kit.
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { What } from "@/features/organisation/activity-row";
import { relativeDate } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { initials, type useAsks } from "./frame";
import { OrgFrame } from "./org";
import { Kpi, Kpis, MonthBars, Panel, PanelRow, Panels, ReportButton, ReportHead, Summary, saveCsv } from "./report";

type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;
type Span = "month" | "quarter" | "half";
const MONTHS: Record<Span, number> = { month: 1, quarter: 3, half: 6 };

export function OverviewBoard() {
  return (
    <OrgFrame current="overview" enter>
      {({ name, atHome, asks }) => (atHome ? null : <Overview name={name} asks={asks} />)}
    </OrgFrame>
  );
}

function Overview({ name, asks }: { name: string; asks: ReturnType<typeof useAsks> }) {
  const { t, locale } = useI18n();
  const [data, setData] = useState<Dashboard | null>(null);
  const [span, setSpan] = useState<Span>("quarter");
  useEffect(() => {
    api.getOrganisationDashboard().then(setData, () => {});
  }, []);

  const byMonth = useMemo(() => data?.actions_by_month ?? [], [data]);
  const n = MONTHS[span];
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const done = data ? sum(byMonth.slice(-n)) : null;
  // The period before, where the six months reach back that far.
  const delta = byMonth.length >= 2 * n ? (done ?? 0) - sum(byMonth.slice(-2 * n, -n)) : undefined;
  const here = (asks ?? []).filter((a) => a.sender === name);
  const activity = data?.can_read_activity ? data.activity : [];

  const csv = () =>
    saveCsv(`activity-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["created_at", "user", "action", "target_type", "target_id"],
      ...activity.map((a) => [a.created_at, a.user, a.action, a.target_type, a.target_id]),
    ]);

  return (
    <>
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

      <Kpis>
        <Kpi
          label={t("board.overview.members")}
          value={data?.members ?? null}
          note={<Link href="/settings/access">{t("board.org.people")} →</Link>}
        />
        <Kpi label={t("board.overview.apps")} value={data?.apps ?? null} note={<Link href="/apps">{t("board.overview.store")} →</Link>} />
        <Kpi label={t("board.overview.actions")} value={done} delta={delta} note={t(`board.overview.in_${span}`)} />
        <Kpi
          label={t("board.overview.waiting")}
          value={asks ? here.length : null}
          note={t(here.length ? "board.overview.waiting_you" : "board.org.clear")}
        />
      </Kpis>

      <Panels>
        <Panel
          title={t("board.overview.waiting")}
          note={<Link href="/board/org">{t("board.org.todo")} →</Link>}
          empty={t("board.org.clear")}
        >
          {here.slice(0, 4).map((a) => (
            <PanelRow
              key={a.id}
              title={a.title}
              line={`${a.app} · ${relativeDate(a.created_at, "", locale)}`}
              end={
                <Link href={a.link || "/account/requests"} className="text-[13px] font-bold text-[var(--board)]">
                  {t("board.org.open")}
                </Link>
              }
            />
          ))}
        </Panel>
        <Panel
          title={t("board.overview.recent")}
          note={data && !data.can_read_activity ? t("board.overview.admin_only") : undefined}
          empty={t(data && !data.can_read_activity ? "board.overview.admin_only" : "board.overview.no_activity")}
        >
          {activity.slice(0, 4).map((a) => (
            <PanelRow
              key={a.id}
              mark={<Avatar name={a.user} />}
              title={<What entry={a} />}
              end={<small className="shrink-0 text-[12px] text-subtle">{relativeDate(a.created_at, "", locale)}</small>}
            />
          ))}
        </Panel>
        <Panel title={t("board.overview.by_month")}>
          <MonthBars counts={byMonth} label={(m) => t("board.overview.month_n", { n: m.getMonth() + 1 })} />
        </Panel>
        <Panel title={t("board.overview.shortcuts")}>
          {(
            [
              ["board.org.people", "/settings/access"],
              ["board.overview.apps", "/apps"],
              ["board.org.reports", "/reports"],
              ["board.org.manage", "/settings/general"],
            ] as const
          ).map(([label, href]) => (
            <Link key={href} href={href} className="block hover:bg-surface-hover">
              <PanelRow mark={<Avatar name={t(label)} />} title={t(label)} end={<span className="text-subtle">→</span>} />
            </Link>
          ))}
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
    </>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full text-[11px] font-extrabold",
        "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] text-[var(--board)]",
      )}
    >
      {initials(name) || "·"}
    </span>
  );
}
