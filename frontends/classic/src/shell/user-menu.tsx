"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The workspace's account menu: the menu itself (./account-menu, which the console draws too, needing no
// workspace API) with what a workspace adds — the language kept on the account, and the way home from an
// organisation (docs/CONSOLE_PACKAGE.md).

import React from "react";
import { api } from "@/shell/api";
import { AccountMenu } from "@/shell/account-menu";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";

export { initialsOf, MODES, type UserMenuLink } from "@/shell/account-menu";

export default function UserMenu(props: Omit<React.ComponentProps<typeof AccountMenu>, "saveLocale" | "goHome">) {
  const away = !!props.user && !isHome({ kind: props.user.workspace_kind });
  // The account menu's one way between workspaces: home. Another organisation is the sidebar's card (TenantSwitcher).
  const { tenants, switchTo } = useTenants(away);
  const homeId = tenants?.find((option) => isHome(option))?.id ?? "";
  return (
    <AccountMenu
      {...props}
      saveLocale={(locale) => void api.updatePreferences({ locale: locale as "mn" | "en" }).catch(() => undefined)}
      goHome={away && homeId ? () => void switchTo(homeId) : undefined}
    />
  );
}
