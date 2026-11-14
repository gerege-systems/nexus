"use client";

/**
 * «Самбар» › «Тойм» of the person's side (/board), as the classic «Самбар» (features/home/home-board) draws it:
 * the title and a line under it; what waits on the person, a row each (only when something does); four
 * figures; the actions month by month and by kind; what they did lately. Platform data only — no app's business.
 * The greeting line, the «Хувь хүн» card, «Эхлүүлэх» (the services' own tab) and the menu's note are gone
 * (2026-11-14): each repeated something, or said nothing a person needs.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { Hourglass } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { auditAction } from "@/features/console/audit-action";
import { Figure, MonthBars, Panel, Shares, TodoList, countBy, monthLabels } from "@/shared/dashboard-kit";
import { TIME_ZONE, relativeDate } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { DashMenu } from "./dash-menu";
import { BoardFrame, card, useAsks } from "./frame";
import { WithMenu } from "./side-menu";

type Profile = Awaited<ReturnType<typeof api.profile>>;
type Dashboard = Awaited<ReturnType<typeof api.profileDashboard>>;

export function MeBoard() {
  const { t, locale } = useI18n();
  const asks = useAsks();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  useEffect(() => {
    api.profile().then(setProfile, () => {});
    api.profileDashboard().then(setDashboard, () => {});
    api.getMyItems().then(
      (r) => setMine(r.items.filter((i) => i.status === "PENDING").length),
      () => setMine(0),
    );
  }, []);

  const tag = locale === "mn" ? "mn-MN" : "en-GB";
  const today = new Intl.DateTimeFormat(tag, { weekday: "long", month: "long", day: "numeric", timeZone: TIME_ZONE }).format(new Date());
  const waiting = asks ?? [];
  const months = dashboard?.actions_by_month ?? [];
  const activity = dashboard?.activity ?? [];
  const byKind = countBy(activity, (a) => auditAction(a.action, t));
  const none = <p className="m-0 py-10 text-center text-sm text-subtle">{t("board.overview.no_activity")}</p>;

  return (
    <BoardFrame side="me" me={profile?.name || ""} waiting={waiting.length}>
      <WithMenu menu={<DashMenu side="me" current="home" />}>
        <header>
          <h1 className="m-0">{t("board.home")}</h1>
          <p className="m-0 mt-1 text-sm text-subtle">{profile?.name ? `${profile.name} · ${today}` : today}</p>
        </header>

        {/* What waits on the person, a row each with the way to it. */}
        <TodoList
          items={waiting.slice(0, 5).map((a) => ({
            tone: "amber",
            icon: <Hourglass />,
            title: [a.title, a.sender || a.app].filter(Boolean).join(" · "),
            action: t("board.org.open"),
            href: a.link || "/account/messages?f=requests",
          }))}
        />

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Figure label={t("board.home.on_you")} value={asks ? waiting.length : "…"} />
          <Figure label={t("board.home.on_others")} value={mine ?? "…"} />
          <Figure label={t("board.me.my_orgs")} value={profile ? (profile.organisations?.length ?? 0) : "…"} />
          <Figure label={t("board.home.this_month")} value={months.at(-1) ?? "…"} sub={t("board.home.actions")} />
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title={t("board.home.by_month")}>
            {months.length ? <MonthBars counts={months} labels={monthLabels(months.length, tag, TIME_ZONE)} /> : none}
          </Panel>
          <Panel title={t("board.home.by_kind")}>{byKind.length ? <Shares rows={byKind} /> : none}</Panel>
        </section>

        <section className={cn(card, "flex flex-col")}>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="m-0 text-[16px] font-bold">{t("board.home.recent")}</h2>
            <Link href="/board/report" className="text-sm font-bold text-[var(--board)]">
              {t("board.people.all")} →
            </Link>
          </div>
          {activity.length === 0
            ? none
            : activity.slice(0, 5).map((a) => (
                <div key={a.id} className="mx-5 flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                  <span className="min-w-0 flex-1 truncate text-sm">{auditAction(a.action, t)}</span>
                  <small className="shrink-0 text-sm text-subtle">{relativeDate(a.created_at, "", locale)}</small>
                </div>
              ))}
        </section>
      </WithMenu>
    </BoardFrame>
  );
}
