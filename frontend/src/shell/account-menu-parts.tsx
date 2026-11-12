"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The account menu's two rows as contract.mn's (features/contract/bar): the workspace as a card that
// changes it — a person's own «Хувийн», as «Хувь хүн», with their own letters — and «Тусламж ↗», the
// deployment's guide (BRAND_DOCS_URL) when it has one.

import { ArrowUpRight, ChevronRight, CircleHelp } from "lucide-react";

import { DropdownMenuItem } from "@gerege-systems/ui";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";

export function WorkspaceCard({ initials, name, role, onSwitch }: { initials: string; name: string; role: string; onSwitch: () => void }) {
  const { t } = useI18n();
  return (
    <DropdownMenuItem
      onSelect={onSwitch}
      aria-label={`${name} — ${t("web.phone.switch_workspace")}`}
      className="flex min-w-0 items-center gap-2.5 rounded-[14px]! border border-accent/30 bg-accent-soft p-[6px] pe-3 data-[highlighted]:border-accent"
    >
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-surface text-xs font-extrabold text-accent">
        {initials}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="truncate text-[13px] text-foreground">{name}</b>
        <span className="self-start rounded-[5px] bg-surface px-1.5 py-px text-[11px] font-bold text-accent-subtle-foreground">{role}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
    </DropdownMenuItem>
  );
}

export function HelpRow({ className, tile }: { className: string; tile: string }) {
  const { t } = useI18n();
  const brand = useBrand();
  if (!brand.docsUrl) return null;
  return (
    <DropdownMenuItem asChild className={className}>
      <a href={brand.docsUrl} target="_blank" rel="noopener noreferrer">
        <span aria-hidden className={tile}>
          <CircleHelp />
        </span>
        <span className="flex-1">{t("web.menu.help")}</span>
        <ArrowUpRight aria-hidden className="size-4 text-subtle" />
      </a>
    </DropdownMenuItem>
  );
}
