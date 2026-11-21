"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The account menu's two rows as contract.mn's (features/contract/bar): the workspace as a card that
// changes it — a person's own «Хувийн», as «Хувь хүн», with their own letters — and «Тусламж ↗», the
// deployment's guide (BRAND_DOCS_URL) when it has one; and signing out, drawn as the workspace card, red.

import { ArrowUpRight, ChevronRight, CircleHelp, LogOut } from "lucide-react";

import { DropdownMenuItem } from "@gerege-systems/ui";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { DEFAULT_LOOK, useTheme } from "@/shell/theme";

export function WorkspaceCard({ initials, name, role, onSwitch }: { initials: string; name: string; role: string; onSwitch: () => void }) {
  const { t } = useI18n();
  return (
    <DropdownMenuItem
      onSelect={onSwitch}
      aria-label={`${name} — ${t("web.phone.switch_workspace")}`}
      className="flex min-w-0 items-center gap-2.5 rounded-[14px]! border border-accent/30 bg-accent-soft p-[6px] pe-3 data-[highlighted]:border-accent"
    >
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-xs font-extrabold text-accent">
        {initials}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="truncate text-[13px] text-foreground">{name}</b>
        <span className="max-w-full self-start truncate rounded-[5px] bg-surface px-1.5 py-px text-[11px] font-bold text-accent-subtle-foreground">
          {role}
        </span>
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

export function LogoutItem({ onLogout }: { onLogout: () => void }) {
  const { t } = useI18n();
  return (
    <DropdownMenuItem
      onSelect={onLogout}
      aria-label={t("web.action.logout")}
      className="tone-red flex min-w-0 items-center gap-2.5 rounded-[14px]! border border-[var(--tone-line)] bg-[var(--tone-soft)] p-[6px] pe-3 text-[var(--tone-ink)] data-[highlighted]:border-[var(--tone-ink)] data-[highlighted]:bg-[var(--tone-soft)] data-[highlighted]:text-[var(--tone-ink)]"
    >
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-surface [&_svg]:size-[18px]">
        <LogOut />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="truncate text-[13px]">{t("web.action.logout")}</b>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 opacity-70" />
    </DropdownMenuItem>
  );
}

/**
 * «Бичиг»: the three standard type sizes (app/type-sizes.css), as radio items in the account menu's tray.
 * Kept on their own (theme.fs), so choosing one leaves the look and a deployment's colours as they are.
 */
export function TextSizeItems({ className, onSelect }: { className: (on: boolean) => string; onSelect: (event: Event) => void }) {
  const { t } = useI18n();
  const theme = useTheme();
  const size = theme.fs ?? theme.look?.fs ?? DEFAULT_LOOK.fs;
  return (["sm", "md", "lg"] as const).map((fs) => (
    <DropdownMenuItem
      key={fs}
      role="menuitemradio"
      aria-checked={size === fs}
      onSelect={(event) => {
        onSelect(event);
        theme.updateTheme({ fs });
      }}
      className={className(size === fs)}
    >
      <span className="truncate">{t(`appearance.look.fs.${fs}`)}</span>
    </DropdownMenuItem>
  ));
}
