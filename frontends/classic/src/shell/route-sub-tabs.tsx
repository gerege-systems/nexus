"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { SETTINGS_TABS } from "@/shared/settings-tabs";
import { orgIdIn, withOrgId, withoutOrgId } from "@/shared/org-path";
import { useAccess } from "@/shell/permissions";

/** A settings entry's tabs, which are routes of their own (shared/settings-tabs), listed under it as SubTabs lists ?tab= ones. */
export function RouteSubTabs({
  path,
  here,
  onNavigate,
  inList = true,
}: {
  path: string;
  /** The entry that is the current page: the tabs show under it only. */
  here: string;
  onNavigate?: () => void;
  inList?: boolean;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { isAdmin } = useAccess();
  // The menu names an organisation's screens under its id; the tabs are listed without it (src/shared/org-path.ts).
  const tabs = (SETTINGS_TABS[withoutOrgId(path)] || [])
    .filter((tab) => !tab.admin || isAdmin)
    .map((tab) => ({ ...tab, href: withOrgId(orgIdIn(path), tab.href) }));
  if (path !== here || tabs.length < 2) return null;
  const list = (
    <ul className="ms-[21px] mt-0.5 mb-1 flex flex-col gap-0.5 border-s-[1.5px] border-line ps-3">
      {tabs.map((tab) => {
        const on = pathname === tab.href || (!tab.exact && pathname.startsWith(`${tab.href}/`));
        return (
          <li key={tab.href}>
            <Link
              href={tab.href}
              onClick={onNavigate}
              aria-current={on ? "true" : undefined}
              className={cn(
                "flex h-8 items-center rounded-[8px] px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on
                  ? "bg-accent-soft font-bold text-accent-subtle-foreground shadow-[inset_2px_0_0_var(--accent)] dark:bg-accent-soft"
                  : "font-semibold text-subtle hover:text-foreground",
              )}
            >
              {t(tab.label)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
  // The classic sidebar's entries are a list; the v2 one's are links in a <nav>.
  return inList ? <li>{list}</li> : list;
}
