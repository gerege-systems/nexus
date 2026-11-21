"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A workspace on a phone (usePhone), whichever design the desktop is in, as an iPhone app: tabs along the
// bottom — «Харилцагчид» (the chats), «Файлын сан», «Миний мэдээлэл» (a home's) and «Тохиргоо» (every other
// place: «Самбар», «Үйлчилгээ», the settings' screens and the apps as iOS's Settings, then the account: the
// workspace, notifications, language, mode, signing out — shell/phone-settings). The workspace
// dialog lists every workspace the person has and switches to the one chosen (shell/tenant-choices).

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CircleUserRound, HardDrive, LayoutGrid, MessageCircle, Settings } from "lucide-react";

import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { PhoneFrame, type PhoneMenuGroup } from "@/shell/phone-frame";
import { PhoneSettings } from "@/shell/phone-settings";
import { useTenants } from "@/shell/tenant-choices";
import type { Tile } from "@/shell/shell-parts";
import { initialsOf } from "@/shell/user-menu";
import { WorkspaceDialog } from "@/shell/workspace-dialog";
import { MenuIcon } from "@/shell/icons";
import { withOrgId } from "@/shared/org-path";

const MEMBERS = "/org/settings/access";
const MESSAGES = "/account/messages";
const PROFILE = "/account/profile";

export function WorkspacePhone({
  admin,
  person,
  tenant,
  user,
  apps,
  memberCount,
  platformMenus,
  onLogout,
  banners,
  children,
}: {
  /** An administrator, for the role under the workspace's name. */
  admin: boolean;
  /** A person's home rather than an organisation. */
  person: boolean;
  tenant: { id?: string; slug?: string; name: string };
  user: { name?: string; email?: string };
  /** The installed apps, the menu's own group, each with its screens. */
  apps: (Tile & { links?: { href: string; label: string }[] })[];
  memberCount: number | null;
  /** The platform's own menu (groups and rows), as the desktop sidebar has it. */
  platformMenus: { id: string; parent_id?: string; label: string; path?: string; icon: string; order: number }[];
  onLogout: () => void;
  banners?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [picking, setPicking] = useState(false);
  const { choices: tenants, switchTo } = useTenants(true);
  const under = (href: string) => pathname === href || pathname.startsWith(href + "/");
  // The App Store is a computer's: a phone's «Тохиргоо» leaves it out.
  const store = "/apps";
  const role = person ? t("web.label.my_home") : t(admin ? "web.role.admin" : "web.role.member");

  const roots = platformMenus.filter((m) => !m.parent_id).sort((a, b) => a.order - b.order);
  const paths = platformMenus.map((m) => m.path || "").filter(Boolean);
  // The row lit is the longest path the page sits under, so «Тохиргоо» does not light inside «Интеграц».
  const lit = paths.filter(under).sort((a, b) => b.length - a.length)[0];
  const platformGroups: PhoneMenuGroup[] = roots
    .map((root) => ({
      heading: root.label,
      items: platformMenus
        .filter((m) => m.parent_id === root.id && m.path && m.path !== store)
        .sort((a, b) => a.order - b.order)
        .map((m) => ({
          href: m.path!,
          label: m.label,
          icon: <MenuIcon name={m.icon} />,
          on: m.path === lit,
          badge: m.path === withOrgId(tenant.slug, MEMBERS) ? (memberCount ?? undefined) : undefined,
        })),
    }))
    .filter((group) => group.items.length);
  const appGroup: PhoneMenuGroup[] = apps.length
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
              (app.links?.length ?? 0) > 1 ? app.links!.map((link) => ({ ...link, on: pathname === link.href.split("?")[0] })) : undefined,
          })),
        },
      ]
    : [];
  const menu: PhoneMenuGroup[] =
    platformGroups.length > 1
      ? [...platformGroups.slice(0, -1), ...appGroup, platformGroups[platformGroups.length - 1]]
      : [...platformGroups, ...appGroup];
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
  const account = {
    user,
    workspace: person
      ? { name: t("web.label.personal"), role: t("web.label.my_home"), initialsOf: user.name || user.email }
      : { name: tenant.name, role },
    onSwitchWorkspace: () => setPicking(true),
    onLogout,
  };
  const here = { key: "here", initials: initialsOf(tenant.name), name: tenant.name, role, on: true, onPick: () => {} };
  // «Файлын сан» is a tab of its own where the workspace's files are this person's (their home, or as its
  // administrator: its API is RequireAdminOrOwnHome).
  const storage = person ? "/account/settings/storage" : admin ? withOrgId(tenant.slug, "/org/settings/storage") : "";
  // «Миний мэдээлэл», the person's details: a home's (an organisation's session would move home to show them).
  const profile = person ? PROFILE : "";
  // The chats, the files and the person's details are tabs of their own; every other row is «Тохиргоо»'s.
  // The distribution's own tab (BRAND_PHONE_TAB_PATH, contract.mn's «Гэрээ»), beside the chats.
  const extra = useBrand().phoneTab;
  const own = [MESSAGES, extra.href, storage, profile].filter(Boolean);
  const settingsRows = menu.map((g) => ({ ...g, items: g.items.filter((item) => !own.includes(item.href)) })).filter((g) => g.items.length);
  const places = [
    { href: MESSAGES, label: t("messages.view.title"), icon: <MessageCircle />, on: under(MESSAGES) },
    ...(extra.href
      ? [
          {
            href: extra.href,
            label: extra.label || extra.href.split("/").filter(Boolean).pop() || "",
            icon: <MenuIcon name={extra.icon} />,
            on: under(extra.href.split("?")[0]),
          },
        ]
      : []),
    ...(storage ? [{ href: storage, label: t("web.phone.storage"), icon: <HardDrive />, on: under(storage) }] : []),
    ...(profile ? [{ href: profile, label: t("web.phone.profile"), icon: <CircleUserRound />, on: under(profile) }] : []),
    {
      href: "#settings",
      label: t("web.menu.settings"),
      icon: <Settings />,
      // A page reached from it keeps it lit.
      on: !own.some(under),
      panel: <PhoneSettings groups={settingsRows} account={account} />,
    },
  ];

  return (
    <PhoneFrame
      workspaces={workspaces.length ? workspaces : [here]}
      user={{ initials: initialsOf(name), name, sub: user.email || "" }}
      menu={[]}
      places={places}
      bell={null}
      onLogout={onLogout}
      banners={banners}
    >
      {children}
      {/* Changing the workspace: the computer's popup (shell/workspace-dialog), as contract.mn's. */}
      <WorkspaceDialog open={picking} onOpenChange={setPicking} current={tenant.id} />
    </PhoneFrame>
  );
}
