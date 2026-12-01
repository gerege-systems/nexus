"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's «Нүүр» (shared/desk, esign's desk): what is left to set up — its record, its people, an app —
// each a card; picked, one sentence and the facts in the middle, «Одоо»'s one button on the right. An administrator's
// steps; a member sees nothing waiting. The overview and the report are the bar's 📊 (/org/overview).

import "@/shared/i18n/apps/reports";
import { useEffect, useState } from "react";
import { ClipboardCheck, LayoutGrid, Users } from "lucide-react";
import { Desk, type DeskItem } from "@/shared/desk";
import { useI18n } from "@/shared/i18n";
import { profileCompleteness, type Organisation } from "@/shared/org-profile";
import { useAccess, useOrgPath } from "@/shell/access";
import { api } from "@/shell/api";

type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;

export function OrganisationDesk() {
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const orgPath = useOrgPath();
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [data, setData] = useState<Dashboard | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    Promise.all([api.getOrganisation(), api.getOrganisationDashboard()]).then(
      ([org, dashboard]) => {
        setOrganisation(org);
        setData(dashboard);
        setDone(true);
      },
      () => setDone(true),
    );
  }, []);

  const profile = organisation ? profileCompleteness(organisation) : null;
  const items: DeskItem[] =
    isAdmin && organisation && data && profile
      ? ([
          profile.filled < profile.total && {
            id: "profile",
            icon: <ClipboardCheck />,
            title: t("core.dashboard.setup.profile_t"),
            sub: `${profile.filled} / ${profile.total}`,
            sentence: t("desk.org.profile_d"),
            facts: [[t("desk.org.filled"), `${profile.filled} / ${profile.total}`]],
            action: { label: t("core.dashboard.cta.fill"), href: orgPath("/org/settings/general") },
            dot: "turn",
          },
          data.members <= 1 && {
            id: "members",
            icon: <Users />,
            title: t("core.dashboard.setup.members_t"),
            sub: `${data.members}`,
            sentence: t("desk.org.members_d"),
            facts: [[t("desk.org.members"), `${data.members}`]],
            action: { label: t("core.dashboard.cta.invite"), href: orgPath("/org/settings/members") },
            dot: "turn",
          },
          data.apps === 0 && {
            id: "apps",
            icon: <LayoutGrid />,
            title: t("core.dashboard.setup.app_t"),
            sub: `${data.apps}`,
            sentence: t("desk.org.apps_d"),
            action: { label: t("core.dashboard.cta.store"), href: "/apps" },
            dot: "turn",
          },
        ].filter(Boolean) as DeskItem[])
      : [];

  return (
    <Desk
      loading={!done}
      items={items}
      normal={[
        { label: t("web.notifications.title"), href: orgPath("/org/messages/notifications") },
        { label: t("reports.home.title"), href: orgPath("/org/overview") },
      ]}
    />
  );
}
