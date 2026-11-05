"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A workspace on a phone (usePhone), in the 2026-10 mobile prototype's frame
// (shell/phone-frame), whichever design the desktop is in. An organisation's
// places are the dashboard, the store, the members and the settings; a
// person's home has the dashboard, their store and their settings. The menu
// lists the same, the dashboard's two tabs under its row and the installed
// apps as a group of their own; the workspace sheet lists every workspace the
// person has and switches to the one chosen (shell/tenant-choices).

import type { ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Gauge, Inbox, LayoutGrid, Settings, Store, Users } from "lucide-react";

import { useI18n } from "@/shared/i18n";
import { PhoneFrame, type PhoneMenuGroup } from "@/shell/phone-frame";
import { useTenants } from "@/shell/tenant-choices";
import type { Tile } from "@/shell/shell-parts";
import { initialsOf } from "@/shell/user-menu";
import { PhoneAccountMenu } from "@/shell/phone-account-menu";

const MEMBERS = "/settings/access";
const REQUESTS = "/account/requests";
const SERVICES = "/account/services";

export function WorkspacePhone({
  home,
  admin,
  person,
  tenant,
  user,
  apps,
  memberCount,
  onLogout,
  banners,
  children,
}: {
  /** The workspace's dashboard. */
  home: string;
  /** The store and the members are an administrator's (the menu's rule, workspace/menu). */
  admin: boolean;
  /** A person's home rather than an organisation. */
  person: boolean;
  tenant: { id?: string; name: string };
  user: { name?: string; email?: string };
  /** The installed apps, the menu's own group, each with its screens. */
  apps: (Tile & { links?: { href: string; label: string }[] })[];
  memberCount: number | null;
  onLogout: () => void;
  banners?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const { choices: tenants, switchTo } = useTenants(true);
  const under = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const store = person ? "/account/apps" : "/apps";
  const settings = person ? "/account/settings" : "/settings/general";
  // The App Store is a row of Тохиргоо on a phone, so Тохиргоо stays lit inside it.
  const settingsOn = (person ? under("/account/settings") : under("/settings") && !under(MEMBERS)) || under(store);
  const role = person ? t("web.label.my_home") : t(admin ? "web.role.admin" : "web.role.member");
  const showStore = person || admin;
  const showMembers = !person && admin;

  // The tab bar in the sidebar's order too: «Үйл ажиллагаа», «Үйлчилгээ», «Самбар».
  const places = [
    { href: REQUESTS, label: t("web.requests.title"), icon: <Inbox />, on: under(REQUESTS) },
    { href: SERVICES, label: t("web.services.title"), icon: <LayoutGrid />, on: under(SERVICES) },
    { href: home, label: t("web.menu.board"), full: t("web.menu.dashboard"), icon: <Gauge />, on: under(home) },
    ...(showMembers ? [{ href: MEMBERS, label: t("core.dashboard.members"), icon: <Users />, on: under(MEMBERS) }] : []),
    { href: settings, label: t("web.menu.settings"), icon: <Settings />, on: settingsOn },
  ];
  const menu: PhoneMenuGroup[] = [
    {
      heading: person ? t("web.label.my_home") : t("web.menu.organisation"),
      items: [
        // The desktop sidebar's order (backend workspace/menu): «Үйл ажиллагаа», «Үйлчилгээ», «Хянах самбар».
        {
          href: REQUESTS,
          label: t("web.requests.title"),
          icon: <Inbox />,
          on: under(REQUESTS),
          children: [
            { href: REQUESTS, label: t("web.inbox.title"), on: pathname === REQUESTS },
            { href: `${REQUESTS}/outbox`, label: t("web.inbox.sent"), on: under(`${REQUESTS}/outbox`) },
            { href: `${REQUESTS}/notifications`, label: t("web.notifications.title"), on: under(`${REQUESTS}/notifications`) },
          ],
        },
        { href: SERVICES, label: t("web.services.title"), icon: <LayoutGrid />, on: under(SERVICES) },
        {
          href: home,
          label: t("web.menu.dashboard"),
          icon: <Gauge />,
          on: under(home),
          children: [
            { href: home, label: t("home.tab.profile"), on: under(home) && tab !== "activity" },
            { href: `${home}?tab=activity`, label: t("home.tab.activity"), on: under(home) && tab === "activity" },
          ],
        },
        ...(showMembers
          ? [{ href: MEMBERS, label: t("core.dashboard.members"), icon: <Users />, on: under(MEMBERS), badge: memberCount ?? undefined }]
          : []),
      ],
    },
    ...(apps.length
      ? [
          {
            heading: t("web.label.apps"),
            items: apps.map((app) => ({
              // A rail tile opens «Үйл ажиллагаа»; here, where that is a tab of its own, the app's first screen.
              href: app.links?.[0]?.href ?? app.href,
              label: app.label,
              icon: app.icon ?? <LayoutGrid />,
              on: app.active,
              // More than one screen: each is a row under the app's, as in the sidebar.
              children:
                (app.links?.length ?? 0) > 1
                  ? app.links!.map((link) => ({ ...link, on: pathname === link.href.split("?")[0] }))
                  : undefined,
            })),
          },
        ]
      : []),
    // «Тохиргоо», as the sidebar has it: «Ерөнхий» and the App Store, each a row.
    {
      heading: t("web.menu.settings"),
      items: [
        { href: settings, label: t("web.phone.settings.general"), icon: <Settings />, on: settingsOn && !under(store) },
        ...(showStore ? [{ href: store, label: t("web.menu.app_store"), icon: <Store />, on: under(store) }] : []),
      ],
    },
  ];
  const name = user.name || user.email || "";
  const workspaces = (tenants ?? []).map((option) => {
    const personal = option.kind === "personal";
    const label = personal ? t("web.label.my_home") : option.name;
    return {
      key: option.id,
      initials: initialsOf(label),
      name: label,
      role: personal ? name : option.slug,
      on: option.id === tenant.id,
      onPick: () => void switchTo(option.id),
    };
  });
  const here = { key: "here", initials: initialsOf(tenant.name), name: tenant.name, role, on: true, onPick: () => {} };

  return (
    <PhoneFrame
      workspace={{ initials: initialsOf(tenant.name), name: tenant.name, role }}
      workspaces={workspaces.length ? workspaces : [here]}
      user={{ initials: initialsOf(name), name, sub: user.email || "" }}
      menu={menu}
      places={places}
      // The bar's right end is the account: who, profile / notifications / settings, sign out.
      bell={<PhoneAccountMenu user={user} settings={settings} onLogout={onLogout} />}
      onLogout={onLogout}
      banners={banners}
    >
      {children}
    </PhoneFrame>
  );
}
