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
// is the desktop sidebar's (backend workspace/menu), drawn the phone's way, the
// installed apps a group of their own; the workspace sheet lists every workspace the
// person has and switches to the one chosen (shell/tenant-choices).

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gauge, LayoutGrid, MessageCircle, Settings } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { segItem, segTrack } from "@/shared/messages-shell";
import { PhoneFrame, type PhoneMenuGroup } from "@/shell/phone-frame";
import { useTenants } from "@/shell/tenant-choices";
import type { Tile } from "@/shell/shell-parts";
import { initialsOf } from "@/shell/user-menu";
import { PhoneAccountMenu } from "@/shell/phone-account-menu";
import { WorkspaceDialog } from "@/shell/workspace-dialog";
import { MenuIcon } from "@/shell/icons";

const MEMBERS = "/settings/access";
const SERVICES = "/account/services";
const MESSAGES = "/account/messages";

export function WorkspacePhone({
  home,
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
  /** The workspace's dashboard. */
  home: string;
  /** An administrator, for the role under the workspace's name. */
  admin: boolean;
  /** A person's home rather than an organisation. */
  person: boolean;
  tenant: { id?: string; name: string };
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
  // The App Store is an organisation's: a person has none.
  const store = "/apps";
  // «Тохиргоо» lands on the profile, the settings' first row: a person's own, or the organisation's.
  const settings = person ? "/account/profile" : "/settings/general";
  // The App Store and the members are rows of Тохиргоо on a phone, so Тохиргоо stays lit inside them.
  const settingsOn = (person ? under("/account/settings") || under("/account/profile") : under("/settings")) || under(store);
  const role = person ? t("web.label.my_home") : t(admin ? "web.role.admin" : "web.role.member");

  // The tab bar in the sidebar's order too: «Харилцаа», «Үйлчилгээ», «Самбар», «Тохиргоо».
  // Five at most, so it fits a 360px phone: the members are the menu's row (badged there), not a tab.
  const places = [
    { href: MESSAGES, label: t("messages.view.title"), icon: <MessageCircle />, on: under(MESSAGES) },
    { href: SERVICES, label: t("web.services.title"), icon: <LayoutGrid />, on: under(SERVICES) },
    { href: home, label: t("web.menu.board"), full: t("web.menu.dashboard"), icon: <Gauge />, on: under(home) },
    { href: settings, label: t("web.menu.settings"), icon: <Settings />, on: settingsOn },
  ];
  // The desktop sidebar's own groups and rows (backend workspace/menu), the apps before the last («Тохиргоо»).
  const roots = platformMenus.filter((m) => !m.parent_id).sort((a, b) => a.order - b.order);
  const paths = platformMenus.map((m) => m.path || "").filter(Boolean);
  // The row lit is the longest path the page sits under, so «Тохиргоо» does not light inside «Интеграц».
  const lit = paths.filter(under).sort((a, b) => b.length - a.length)[0];
  const platformGroups: PhoneMenuGroup[] = roots
    .map((root) => ({
      heading: root.label,
      items: platformMenus
        // The App Store is a computer's: a phone's menu leaves it out.
        .filter((m) => m.parent_id === root.id && m.path && m.path !== store)
        .sort((a, b) => a.order - b.order)
        .map((m) => ({
          href: m.path!,
          label: m.label,
          icon: <MenuIcon name={m.icon} />,
          on: m.path === lit,
          badge: m.path === MEMBERS ? (memberCount ?? undefined) : undefined,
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
  // On a settings page, the settings' own screens as a tray of tiles over it (as the Easy board's
  // settings, features/board/side-menu): the one open says its name, the rest are their icon.
  const settingsGroup = platformGroups[platformGroups.length - 1];
  const settingsTray = settingsGroup?.items.some((item) => item.on) ? (
    <nav aria-label={settingsGroup.heading} className={cn(segTrack, "max-w-full shrink-0 self-start overflow-x-auto")}>
      {settingsGroup.items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.on ? "page" : undefined}
          aria-label={item.on ? undefined : item.label}
          title={item.on ? undefined : item.label}
          className={cn(segItem(item.on), "[&>svg]:size-[18px]", !item.on && "w-10 px-0")}
        >
          {item.icon}
          {item.on ? item.label : null}
        </Link>
      ))}
    </nav>
  ) : null;
  const here = { key: "here", initials: initialsOf(tenant.name), name: tenant.name, role, on: true, onPick: () => {} };

  return (
    <PhoneFrame
      workspace={{
        initials: initialsOf(person ? user.name || user.email : tenant.name),
        name: tenant.name,
        role,
        ...(person ? {} : { title: tenant.name, sub: role }),
      }}
      workspaces={workspaces.length ? workspaces : [here]}
      user={{ initials: initialsOf(name), name, sub: user.email || "" }}
      menu={menu}
      places={places}
      // The bar's right end is the account: who, notifications / settings / the workspace, sign out.
      bell={() => (
        <PhoneAccountMenu
          user={user}
          workspace={
            person
              ? { name: t("web.label.personal"), role: t("web.label.my_home"), initialsOf: user.name || user.email }
              : { name: tenant.name, role }
          }
          settings={settings}
          onSwitchWorkspace={() => setPicking(true)}
          onLogout={onLogout}
        />
      )}
      onLogout={onLogout}
      banners={banners}
    >
      {settingsTray}
      {children}
      {/* Changing the workspace: the computer's popup (shell/workspace-dialog), as contract.mn's. */}
      <WorkspaceDialog open={picking} onOpenChange={setPicking} current={tenant.id} />
    </PhoneFrame>
  );
}
