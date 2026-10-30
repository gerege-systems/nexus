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
import { useAccess } from "@/shell/permissions";

// The organisation's «Тохиргоо»: one entry in the menu (/settings), its two
// screens as tabs. The connectors are an administrator's, as their API is.
const TABS: { href: string; label: TranslationKey; admin?: boolean }[] = [
  { href: "/settings/access", label: "web.settings.tab.access" },
  { href: "/settings/integrations", label: "web.settings.tab.integrations", admin: true },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { isAdmin } = useAccess();
  const tabs = TABS.filter((tab) => !tab.admin || isAdmin);
  return (
    <div className="w-full space-y-5">
      {tabs.length > 1 ? (
        <nav aria-label={t("web.settings.tabs")} className="flex w-max gap-1 rounded-full border border-line bg-surface p-1 max-sm:w-full">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={pathname.startsWith(tab.href) ? "page" : undefined}
              className={cn(
                "motion-press inline-flex h-9 items-center justify-center rounded-full px-[18px] text-sm font-semibold text-muted max-sm:flex-1 max-sm:px-2",
                pathname.startsWith(tab.href) && "bg-accent-soft text-accent-subtle-foreground",
              )}
            >
              {t(tab.label)}
            </Link>
          ))}
        </nav>
      ) : null}
      {children}
    </div>
  );
}
