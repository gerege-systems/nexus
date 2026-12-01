"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A picked organisation's two views as tabs in its own panel (docs/FRONTEND_MODERN.md: a screen's categories are tabs
// in the panel, not pages to go into and back out of): its overview and its usage.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useI18n } from "@/shared/i18n";

export function PickedTabs({ base }: { base: string }) {
  const { t } = useI18n();
  const pathname = usePathname() ?? "";
  const tabs: [string, string][] = [
    [base, t("cp.tab.overview")],
    [`${base}/usage`, t("cp.section.usage")],
  ];
  return (
    <nav aria-label={t("cp.section.tenants")} className="flex w-fit items-center gap-1 rounded-[16px] border border-line bg-muted p-1">
      {tabs.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={cn(
            "flex h-9 items-center rounded-[12px] px-3.5 text-[length:var(--t-14)] font-bold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            pathname === href ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
