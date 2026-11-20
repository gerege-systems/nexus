"use client";

/**
 * The organisation's pulse, in platform terms: its people, its apps, what was done in it and what
 * waits on the person — four figures and two panels, the head of the overview (./overview) and of
 * the organisation's home (./org).
 */

import React from "react";
import Link from "next/link";
import { cn } from "@gerege-systems/ui";

import { What } from "@/portals/org/organisation/activity-row";
import { relativeDate } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { initials, type useAsks } from "../../me/board/frame";
import { Kpi, Kpis, Panel, PanelRow, Panels } from "../../me/board/report";

export type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;
export type Span = "month" | "quarter" | "half";
export const MONTHS: Record<Span, number> = { month: 1, quarter: 3, half: 6 };

export function Avatar({ name }: { name: string }) {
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

export function OrgPulse({
  name,
  asks,
  data,
  span,
}: {
  name: string;
  asks: ReturnType<typeof useAsks>;
  data: Dashboard | null;
  span: Span;
}) {
  const { t, locale } = useI18n();
  const byMonth = data?.actions_by_month ?? [];
  const n = MONTHS[span];
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const done = data ? sum(byMonth.slice(-n)) : null;
  // The period before, where the six months reach back that far.
  const delta = byMonth.length >= 2 * n ? (done ?? 0) - sum(byMonth.slice(-2 * n, -n)) : undefined;
  const here = (asks ?? []).filter((a) => a.sender === name);
  const activity = data?.can_read_activity ? data.activity : [];

  return (
    <>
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
                <Link href={a.link || "/account/messages?f=requests"} className="text-[13px] font-bold text-[var(--board)]">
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
      </Panels>
    </>
  );
}
