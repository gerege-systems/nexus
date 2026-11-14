"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's «Самбар» (/organisation/dashboard), drawn as a person's (features/home/home-board) on a
// computer and a phone alike: the title and a line under it; what is left to set up (an administrator's, only
// while something is); four figures; the actions month by month and by kind; then the trail. Everything is read
// from the organisation as it is: a step is done when what it asks for exists, the profile figure counts
// shared/org-profile's fields. The trail is an administrator's — the API sends it to nobody else.
// The greeting, the header's buttons, the faces and app tiles, the tabs and a phone's own layout are gone
// (2026-11-14): each repeated a figure, a step or the menu.

import { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, LayoutGrid, Users } from "lucide-react";
import { Skeleton } from "@gerege-systems/ui";
import { auditAction } from "@/features/console/audit-action";
import { describeError } from "@/shared/api/error";
import { Figure, MonthBars, Panel, Shares, TodoList, countBy, monthLabels, type Todo } from "@/shared/dashboard-kit";
import { TIME_ZONE } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { useSay } from "@/shared/landing-kit";
import { profileCompleteness, type Organisation } from "@/shared/org-profile";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { ActivityTab } from "./activity-tab";

type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;

export function OrganisationBoard() {
  const { t } = useI18n();
  const say = useSay();
  const { isAdmin } = useAccess();
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [data, setData] = useState<Dashboard | null>(null);
  const [failure, setFailure] = useState("");

  const load = useCallback(async () => {
    setFailure("");
    try {
      const [org, dashboard] = await Promise.all([api.getOrganisation(), api.getOrganisationDashboard()]);
      setOrganisation(org);
      setData(dashboard);
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);
  useEffect(() => {
    void load();
  }, [load]);

  const head = (line: string) => (
    <header>
      <h1 className="m-0 truncate">{say("Самбар", "Dashboard")}</h1>
      <p className="m-0 mt-1 text-sm text-subtle">{line}</p>
    </header>
  );
  if (failure)
    return (
      <div className="w-full space-y-5">
        {head(failure)}
        <button type="button" onClick={() => void load()} className="h-10 rounded-full border border-line px-4 text-sm font-semibold">
          {t("base.action.retry")}
        </button>
      </div>
    );
  if (!organisation || !data)
    return (
      <div className="w-full space-y-5">
        {head(t("base.message.loading"))}
        <Skeleton variant="card" className="h-48" />
      </div>
    );

  const name = organisation.name || organisation.legal_name || organisation.slug;
  const profile = profileCompleteness(organisation);
  const locale = say("mn-MN", "en-GB");
  const today = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", timeZone: TIME_ZONE }).format(new Date());

  // What is left to set up, each done when what it asks for exists: an administrator's.
  const todo: Todo[] = isAdmin
    ? ([
        profile.filled < profile.total && {
          tone: "amber",
          icon: <ClipboardCheck />,
          title: t("core.dashboard.setup.profile_t"),
          action: t("core.dashboard.cta.fill"),
          href: "/settings/general",
        },
        data.members <= 1 && {
          tone: "blue",
          icon: <Users />,
          title: t("core.dashboard.setup.members_t"),
          action: t("core.dashboard.cta.invite"),
          href: "/settings/members",
        },
        data.apps === 0 && {
          tone: "violet",
          icon: <LayoutGrid />,
          title: t("core.dashboard.setup.app_t"),
          action: t("core.dashboard.cta.store"),
          href: "/apps",
        },
      ].filter(Boolean) as Todo[])
    : [];
  const months = data.actions_by_month ?? [];
  const byKind = countBy(data.activity, (entry) => auditAction(entry.action, t));
  const none = <p className="m-0 py-10 text-center text-sm text-subtle">{t("profile.dashboard.no_activity")}</p>;

  return (
    <div className="w-full space-y-5">
      {head(`${name} · ${today}`)}

      <TodoList items={todo} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label={t("core.dashboard.members")} value={data.members} sub={t("core.dashboard.unit.people")} />
        <Figure label={t("core.dashboard.apps")} value={data.apps} sub={t("core.dashboard.unit.installed")} />
        <Figure label={t("core.dashboard.profile")} value={`${profile.filled}/${profile.total}`} sub={t("core.dashboard.unit.fields")} />
        <Figure label={say("7 хоногт", "This week")} value={data.actions_last_7_days} sub={say("үйлдэл", "actions")} />
      </div>

      {data.can_read_activity ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title={say("Үйлдэл сар бүрээр", "Actions by month")} sub={say("Сүүлийн 6 сар", "The last six months")}>
            {months.length ? <MonthBars counts={months} labels={monthLabels(months.length, locale, TIME_ZONE)} /> : none}
          </Panel>
          <Panel title={say("Юу хийгдсэн", "What was done")} sub={say("Сүүлийн үйлдлүүд төрлөөр", "Recent actions by kind")}>
            {byKind.length ? <Shares rows={byKind} /> : none}
          </Panel>
        </div>
      ) : null}

      {/* The trail, or why it is closed (a member who is not an administrator). */}
      <ActivityTab data={data} />
    </div>
  );
}
