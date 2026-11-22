"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's «Самбар» (/org/dashboard), drawn as a person's (portals/me/home/home-board) on a
// computer and a phone alike: the title and a line under it; what is left to set up (an administrator's, only
// while something is); four figures; the actions month by month and by kind; then the trail. Everything is read
// from the organisation as it is: a step is done when what it asks for exists, the profile figure counts
// shared/org-profile's fields. The trail is an administrator's — the API sends it to nobody else.
// The greeting, the header's buttons, the faces and app tiles, the tabs and a phone's own layout are gone
// (2026-11-14): each repeated a figure, a step or the menu.

import { useCallback, useContext, useEffect, useState } from "react";
import { ClipboardCheck, LayoutGrid, Users } from "lucide-react";
import { Skeleton } from "@gerege-systems/ui";
import { auditAction } from "@/shared/audit-action";
import { BoardSide, ScreenName, useBoardSide } from "@/shared/board-side";
import { describeError } from "@/shared/api/error";
import { Figure, MonthBars, Panel, Shares, TodoList, countBy, monthLabels, type Todo } from "@/shared/dashboard-kit";
import { todayLine } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { useSay } from "@/shared/landing-kit";
import { profileCompleteness, type Organisation } from "@/shared/org-profile";
import { useAccess, useOrgPath } from "@/shell/access";
import { api } from "@/shell/api";
import { ActivityTab } from "./activity-tab";

type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;

export function OrganisationBoard() {
  const { t } = useI18n();
  const say = useSay();
  const named = useContext(ScreenName);
  const slot = useBoardSide();
  const { isAdmin } = useAccess();
  const orgPath = useOrgPath();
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

  // Named as its row in the left menu («Тойм»); the organisation and the day are the menu's head (shell/layout).
  const head = (line?: string) => (
    <header>
      <h1 className="m-0 truncate">{named ?? say("Нүүр", "Home")}</h1>
      {line ? <p className="m-0 mt-1 text-sm text-subtle">{line}</p> : null}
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
  const today = todayLine(locale);

  // What is left to set up, each done when what it asks for exists: an administrator's.
  const todo: Todo[] = isAdmin
    ? ([
        profile.filled < profile.total && {
          tone: "amber",
          icon: <ClipboardCheck />,
          title: t("core.dashboard.setup.profile_t"),
          action: t("core.dashboard.cta.fill"),
          href: orgPath("/org/settings/general"),
        },
        data.members <= 1 && {
          tone: "blue",
          icon: <Users />,
          title: t("core.dashboard.setup.members_t"),
          action: t("core.dashboard.cta.invite"),
          href: orgPath("/org/settings/members"),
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
      {head(named ? undefined : `${name} · ${today}`)}

      {/* What is left to set up is the right panel's on a computer: the work beside the figures. */}
      {slot ? (
        <BoardSide title={t("board.side.todo")}>
          {todo.length ? <TodoList items={todo} /> : <p className="m-0 text-sm text-subtle">{t("board.side.todo_none")}</p>}
        </BoardSide>
      ) : (
        <TodoList items={todo} />
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label={t("core.dashboard.members")} value={data.members} sub={t("core.dashboard.unit.people")} />
        <Figure label={t("core.dashboard.apps")} value={data.apps} sub={t("core.dashboard.unit.installed")} />
        <Figure label={t("core.dashboard.profile")} value={`${profile.filled}/${profile.total}`} sub={t("core.dashboard.unit.fields")} />
        <Figure label={say("7 хоногт", "This week")} value={data.actions_last_7_days} sub={say("үйлдэл", "actions")} />
      </div>

      {data.can_read_activity ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title={say("Үйлдэл сар бүрээр", "Actions by month")} sub={say("Сүүлийн 6 сар", "The last six months")}>
            {months.length ? <MonthBars counts={months} labels={monthLabels(months.length, locale)} /> : none}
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
