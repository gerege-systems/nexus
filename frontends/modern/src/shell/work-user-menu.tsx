"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Building2,
  Check,
  ChevronUp,
  ExternalLink,
  FileText,
  KeyRound,
  BookOpen,
  LogOut,
  Palette,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/shell/api";
import { LOCALES, useI18n } from "@/shared/i18n";
import { type ColorMode, useTheme } from "@/shell/theme";
import { useTenants } from "@/shell/tenant-choices";
import { initialsOf } from "@/shell/user-menu";

const DOCS = "https://docs.nexus.gerege.net";

/**
 * «Work»'s account menu, from the sidebar's foot (the Nexus Work design): who
 * is signed in, the workspace to switch to, the e-ID, preferences, settings
 * (⌘,), usage, the guide, what changed, API keys, and signing out.
 */
export function WorkUserMenu({
  user,
  onLogout,
  onSettings,
}: {
  user: { name?: string; email?: string; tenant_id?: string } | null;
  onLogout: () => void;
  onSettings: () => void;
}) {
  const { t, locale, setLocale } = useI18n();
  const theme = useTheme();
  const { tenants, choices, switchTo } = useTenants(true);
  const [eid, setEid] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    api
      .profileDashboard()
      .then((d) => alive && setEid(d.eid_linked))
      .catch(() => alive && setEid(null));
    return () => {
      alive = false;
    };
  }, []);

  const initials = initialsOf(user?.name || user?.email || "G");
  const current = tenants?.find((tenant) => tenant.id === user?.tenant_id);
  const eidLine = eid === null ? "" : t(eid ? "work.menu.eid_verified" : "work.menu.eid_missing");
  const item = "min-h-10 gap-3 rounded-[8px] px-2.5 text-sm text-foreground [&_svg]:size-4 [&_svg]:text-muted";
  const right = "ms-auto text-xs text-subtle";
  const modes: ColorMode[] = ["system", "light", "dark"];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("work.menu.account")}
          className="flex min-h-[52px] w-full items-center gap-2.5 rounded-[10px] p-2 text-start outline-none hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:ring-2 data-[state=open]:ring-warning"
        >
          <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-foreground text-xs font-semibold text-background">
            {initials}
          </span>
          <span className="flex min-w-0 flex-1 flex-col leading-[1.25]">
            <b className="truncate text-sm text-foreground">{user?.name || user?.email}</b>
            {eidLine && <small className={cn("truncate text-xs", eid ? "text-success" : "text-subtle")}>{`e-ID · ${eidLine}`}</small>}
          </span>
          <ChevronUp aria-hidden className="size-4 shrink-0 text-subtle" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-[264px] rounded-[14px] p-1.5">
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-foreground text-[10px] font-semibold text-background">
            {initials}
          </span>
          <span className="flex min-w-0 flex-col">
            <b className="truncate text-sm text-foreground">{user?.name}</b>
            <span className="truncate text-xs text-subtle">{user?.email}</span>
          </span>
        </div>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className={cn(item, "min-h-12")}>
            <Building2 aria-hidden />
            <span className="flex min-w-0 flex-col">
              <span>{t("work.menu.switch_workspace")}</span>
              {current && <span className="truncate text-xs text-subtle">{t("work.menu.now", { name: current.name })}</span>}
            </span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-[260px] rounded-[14px] p-1.5">
            {(choices || []).map((tenant) => (
              <DropdownMenuItem
                key={tenant.id}
                role="menuitemradio"
                aria-checked={tenant.id === user?.tenant_id}
                onSelect={() => tenant.id !== user?.tenant_id && void switchTo(tenant.id, true)}
                className={item}
              >
                <span className="min-w-0 flex-1 truncate">{tenant.name}</span>
                {tenant.unregistered && <span className="shrink-0 text-xs text-accent">{t("web.label.register_from_eid")}</span>}
                {tenant.id === user?.tenant_id && <Check aria-hidden className="text-success!" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuItem asChild className={cn(item, "min-h-12")}>
          <Link href="/account/dashboard">
            <ShieldCheck aria-hidden className={eid ? "text-success!" : undefined} />
            <span className="flex flex-col">
              <span>e-ID</span>
              {eidLine && <span className={cn("text-xs", eid ? "text-success" : "text-subtle")}>{eidLine}</span>}
            </span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className={item}>
            <Palette aria-hidden />
            {t("work.menu.preferences")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-[240px] rounded-[14px] p-1.5">
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className={item}>
                {t("work.settings.language")}
                <span className={right}>{LOCALES.find((option) => option.code === locale)?.label}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-[180px] rounded-[14px] p-1.5">
                {LOCALES.map((option) => (
                  <DropdownMenuItem
                    key={option.code}
                    role="menuitemradio"
                    aria-checked={locale === option.code}
                    onSelect={() => {
                      setLocale(option.code);
                      void api.updatePreferences({ locale: option.code }).catch(() => undefined);
                    }}
                    className={item}
                  >
                    {option.label}
                    {locale === option.code && <Check aria-hidden className="ms-auto text-success!" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className={item}>
                {t("work.settings.theme")}
                <span className={right}>{t(`work.settings.${theme.mode}`)}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-[180px] rounded-[14px] p-1.5">
                {modes.map((mode) => (
                  <DropdownMenuItem
                    key={mode}
                    role="menuitemradio"
                    aria-checked={theme.mode === mode}
                    onSelect={() => theme.updateTheme({ mode })}
                    className={item}
                  >
                    {t(`work.settings.${mode}`)}
                    {theme.mode === mode && <Check aria-hidden className="ms-auto text-success!" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuItem onSelect={onSettings} className={item}>
          <Settings aria-hidden />
          {t("work.nav.settings")}
          <span className={right}>⌘,</span>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <Link href="/work/usage">
            <BarChart3 aria-hidden />
            {t("work.nav.usage")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <a href={DOCS} target="_blank" rel="noopener noreferrer">
            <BookOpen aria-hidden />
            {t("work.menu.guide")}
            <ExternalLink aria-hidden className="ms-auto size-3.5!" />
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <a href={`${DOCS}/changelog/`} target="_blank" rel="noopener noreferrer">
            <FileText aria-hidden />
            {t("work.menu.changelog")}
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <Link href="/work/api-keys">
            <KeyRound aria-hidden />
            {t("work.nav.api_keys")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onLogout} className={cn(item, "text-danger [&_svg]:text-danger")}>
          <LogOut aria-hidden />
          {t("work.menu.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
