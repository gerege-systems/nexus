"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Самбар» (/account/dashboard): the title and a line under it, as every screen's; what is left to do (only when
// something is); the person's use in figures and two charts — month by month, and by kind; then what they did.
// Read from GET /profile and /profile/dashboard alone: nothing here is a figure the platform made up. The quick
// actions with nothing behind them (a wallet's), the live mark and the organisations (Тохиргоо › Харьяалагдах
// байгууллага) are gone (2026-11-14).

import { IdCard, PenLine } from "lucide-react";
import { useSay } from "@/shared/landing-kit";
import { TIME_ZONE } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { auditAction } from "@/features/console/audit-action";
import { Figure, MonthBars, Panel, Shares, TodoList, countBy, monthLabels, type Todo } from "@/shared/dashboard-kit";
import { ActivityCard } from "./cards";
import type { PersonHomeData } from "./use-person-home";

export function HomeBoard({ home }: { home: PersonHomeData }) {
  const say = useSay();
  const { t } = useI18n();
  const profile = home.profile!;
  const dashboard = home.dashboard;
  const unread = (home.notifications || []).filter((n) => !n.read_at).length;
  const locale = say("mn-MN", "en-GB");
  const today = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", timeZone: TIME_ZONE }).format(new Date());

  // What is left to do: each a row with where to do it; nothing left, no card.
  const todo = [
    unread > 0 && {
      tone: "violet",
      icon: <PenLine />,
      title: say(`${unread} шинэ зүйл хүлээж байна`, `${unread} new things waiting`),
      href: "/account/messages?f=requests",
      action: say("Харах", "Open"),
    },
    dashboard &&
      !dashboard.eid_linked && {
        tone: "amber",
        icon: <IdCard />,
        title: say("e-ID-ээ холбож дансаа баталгаажуулна уу", "Link your e-ID to verify your account"),
        href: "/account/profile",
        action: say("Холбох", "Link"),
      },
  ].filter(Boolean) as Todo[];

  // The last six months, this one last (GET /profile/dashboard's actions_by_month); the recent actions by kind.
  const months = dashboard?.actions_by_month ?? [];
  const byKind = countBy(dashboard?.activity ?? [], (entry) => auditAction(entry.action, t));

  return (
    <div className="w-full space-y-5">
      <header>
        <h1 className="m-0 truncate">{say("Самбар", "Dashboard")}</h1>
        <p className="m-0 mt-1 text-sm text-subtle">
          {say("Сайн байна уу,", "Hello,")} {profile.name || profile.email} · {today}
        </p>
      </header>

      <TodoList items={todo} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label={say("7 хоногт", "This week")} value={dashboard?.actions_last_7_days ?? "—"} sub={say("үйлдэл", "actions")} />
        <Figure label={say("Энэ сард", "This month")} value={months.at(-1) ?? "—"} sub={say("үйлдэл", "actions")} />
        <Figure
          label={say("Байгууллага", "Organisations")}
          value={profile.organisations?.length ?? 0}
          sub={say("харьяалагддаг", "you belong to")}
        />
        <Figure label={say("Мэдэгдэл", "Notifications")} value={unread} sub={say("уншаагүй", "unread")} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title={say("Үйлдэл сар бүрээр", "Actions by month")} sub={say("Сүүлийн 6 сар", "The last six months")}>
          {months.length ? (
            <MonthBars counts={months} labels={monthLabels(months.length, locale, TIME_ZONE)} />
          ) : (
            <p className="m-0 py-10 text-center text-sm text-subtle">{t("profile.dashboard.no_activity")}</p>
          )}
        </Panel>
        <Panel title={say("Юу хийсэн", "What you did")} sub={say("Сүүлийн үйлдлүүд төрлөөр", "Recent actions by kind")}>
          {byKind.length ? (
            <Shares rows={byKind} />
          ) : (
            <p className="m-0 py-10 text-center text-sm text-subtle">{t("profile.dashboard.no_activity")}</p>
          )}
        </Panel>
      </div>

      <ActivityCard dashboard={dashboard} error={home.dashboardError} full />
    </div>
  );
}
