"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@gerege-systems/ui";
import { useI18n, type TranslationKey } from "@/shared/i18n";

export interface TabLink {
  href: string;
  label: TranslationKey;
  /** Active only on this address, not on the ones under it (a parent route's own tab). */
  exact?: boolean;
}

/** A screen's tabs that are routes of their own: the address says which one is open. */
export function TabLinks({ tabs, label }: { tabs: TabLink[]; label: TranslationKey }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const active = (tab: TabLink) => pathname === tab.href || (!tab.exact && pathname.startsWith(`${tab.href}/`));
  return (
    <nav aria-label={t(label)} className="flex w-max gap-1 rounded-full border border-line bg-surface p-1 max-sm:w-full">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={active(tab) ? "page" : undefined}
          className={cn(
            "motion-press inline-flex h-9 items-center justify-center rounded-full px-[18px] text-sm font-semibold text-muted max-sm:flex-1 max-sm:px-2",
            active(tab) && "bg-accent-soft text-accent-subtle-foreground",
          )}
        >
          {t(tab.label)}
        </Link>
      ))}
    </nav>
  );
}
