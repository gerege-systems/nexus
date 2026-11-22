"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The workspace's account menu: the menu itself (./account-menu, which the console draws too, needing no
// workspace API) with what a workspace adds — the language kept on the account, and the way home from an
// organisation (docs/CONSOLE_PACKAGE.md).

import React, { useEffect } from "react";
import { api } from "@/shell/api";
import { usePathname } from "next/navigation";
import { AccountMenu, type UserMenuLink } from "@/shell/account-menu";
import { rememberPlace } from "@/shell/switch-landing";
import { MenuIcon } from "@/shell/icons";
import { withOrgId } from "@/shared/org-path";
import type { TranslationKey } from "@/shared/i18n";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";

export { initialsOf, MODES, type UserMenuLink } from "@/shell/account-menu";

/** The organisation this browser last worked in, so a person's menu goes straight back to it. */
const LAST_ORG = "gerege_last_org";

export default function UserMenu(props: Omit<React.ComponentProps<typeof AccountMenu>, "saveLocale" | "goHome" | "goOrg">) {
  const signedIn = !!props.user;
  const away = signedIn && !isHome({ kind: props.user!.workspace_kind });
  // The account menu's ways between workspaces: home from an organisation, and from home the organisation last worked
  // in (else the first). Another organisation is the sidebar's card (TenantSwitcher).
  const { tenants, switchTo } = useTenants(signedIn);
  const here = props.user?.tenant_id;
  // Where the person is, for a switch back to this side to land (./switch-landing).
  const pathname = usePathname() ?? "";
  useEffect(() => {
    if (signedIn) rememberPlace(pathname, !away);
  }, [signedIn, away, pathname]);
  useEffect(() => {
    if (!away || !here) return;
    try {
      localStorage.setItem(LAST_ORG, here);
    } catch {}
  }, [away, here]);
  const homeId = tenants?.find((option) => isHome(option))?.id ?? "";
  const orgs = tenants?.filter((option) => !isHome(option) && !option.unregistered) ?? [];
  let last = "";
  try {
    last = localStorage.getItem(LAST_ORG) ?? "";
  } catch {}
  const org = signedIn && !away ? (orgs.find((option) => option.id === last) ?? orgs[0]) : undefined;
  return (
    <AccountMenu
      {...props}
      saveLocale={(locale) => void api.updatePreferences({ locale: locale as "mn" | "en" }).catch(() => undefined)}
      goHome={away && homeId ? () => void switchTo(homeId) : undefined}
      goOrg={org ? { name: org.name, onSwitch: () => void switchTo(org.id) } : undefined}
    />
  );
}

/**
 * An organisation's account menu: the few rows used most, not every setting — its record and staff (as far as the
 * menu grants them, `manage` is «Удирдлага»'s rows the server let through), its report and notifications.
 */
export function orgQuickLinks(
  manage: { id: string; path?: string; label: string; icon: string }[],
  slug: string | undefined,
  t: (key: TranslationKey) => string,
): UserMenuLink[] {
  const granted = ["settings_profile", "platform_members"].flatMap((id) => manage.filter((m) => m.id === id && m.path));
  return [
    ...granted.map((m) => ({ href: m.path!, label: m.label, icon: <MenuIcon name={m.icon} /> })),
    { href: withOrgId(slug, "/org/reports"), label: t("board.report"), icon: <MenuIcon name="chart-column" /> },
    { href: withOrgId(slug, "/org/messages/notifications"), label: t("web.notifications.title"), icon: <MenuIcon name="bell" /> },
  ];
}
