"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The embed line's «Тохиргоо» tab (src/shell/layout.tsx, the embed branch): a
 * phone app's settings screen in place of the web's left menu and account
 * dropdown: the organisation they act in, the current app's menu, the look
 * and the language, and signing out — as grouped lists. A mini app opened by a
 * person signed in with eID has no password, passkey or eID linking to manage. The preferences are UserMenu's (src/shell/theme, src/shared/i18n), drawn as rows.
 */

import Link from "next/link";
import { ChevronRight, LogOut, Monitor, Moon, Settings, Sun, UserRound } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { LOCALES, useI18n, type TranslationKey } from "@/shared/i18n";
import { useTheme, type ColorMode } from "@/shell/theme";

const MODES: { value: ColorMode; icon: typeof Sun; labelKey: TranslationKey }[] = [
  { value: "light", icon: Sun, labelKey: "appearance.mode.light" },
  { value: "dark", icon: Moon, labelKey: "appearance.mode.dark" },
  { value: "system", icon: Monitor, labelKey: "appearance.mode.system" },
];

const group = "overflow-hidden rounded-2xl border border-line bg-surface";
const heading = "mb-2 px-1 text-[13px] font-semibold text-subtle";
const row =
  "flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-start text-[15px] text-foreground outline-none focus-visible:bg-background-muted";
const segment = (on: boolean) =>
  cn(
    "h-8 min-w-10 rounded-lg px-2.5 text-xs font-bold [&_svg]:mx-auto [&_svg]:size-4",
    on ? "bg-surface text-foreground shadow-[0_1px_2px_rgb(15_23_42/10%)]" : "text-subtle",
  );

export default function EmbedSettings({
  workspace,
  menu,
  listed = [],
  onNavigate,
  onLogout,
}: {
  /** The organisation switcher, as the shell draws it. */
  workspace: React.ReactNode;
  /** The current app's screens — what the left menu listed — as grouped lists. */
  menu: React.ReactNode;
  /** What the menu already lists — its paths and its names (/settings/appearance
   *  is /account/settings by a redirect) — so the settings rows do not repeat them. */
  listed?: string[];
  onNavigate: () => void;
  onLogout: () => void;
}) {
  const { t, locale, setLocale, availableLocales } = useI18n();
  const theme = useTheme();
  const locales = LOCALES.filter((option) => availableLocales.includes(option.code));
  const links = [
    { href: "/account/dashboard", label: t("profile.title"), icon: <UserRound aria-hidden /> },
    { href: "/account/settings", label: t("web.menu.settings"), icon: <Settings aria-hidden /> },
  ].filter((link) => !listed.includes(link.href) && !listed.includes(link.label));

  return (
    <div className="flex flex-col gap-6 pb-2">
      <section>
        <h2 className={heading}>{t("web.label.current_workspace")}</h2>
        <div className={cn(group, "p-2")}>{workspace}</div>
      </section>

      {menu}

      <section>
        <h2 className={heading}>{t("web.menu.settings")}</h2>
        <ul className={cn(group, "divide-y divide-line")}>
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} onClick={onNavigate} className={cn(row, "[&>svg:first-child]:size-5 [&>svg:first-child]:text-subtle")}>
                {link.icon}
                <span className="min-w-0 flex-1 truncate">{link.label}</span>
                <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
              </Link>
            </li>
          ))}
          <li className={row}>
            <span className="min-w-0 flex-1">{t("web.field.theme")}</span>
            <span role="radiogroup" aria-label={t("web.field.theme")} className="flex gap-0.5 rounded-[10px] bg-background-muted p-[3px]">
              {MODES.map(({ value, icon: Icon, labelKey }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={theme.mode === value}
                  aria-label={t(labelKey)}
                  title={t(labelKey)}
                  onClick={() => theme.updateTheme({ mode: value })}
                  className={segment(theme.mode === value)}
                >
                  <Icon aria-hidden />
                </button>
              ))}
            </span>
          </li>
          <li className={row}>
            <span className="min-w-0 flex-1">{t("base.field.language")}</span>
            <span
              role="radiogroup"
              aria-label={t("base.field.language")}
              className="flex flex-wrap justify-end gap-0.5 rounded-[10px] bg-background-muted p-[3px]"
            >
              {locales.map((option) => (
                <button
                  key={option.code}
                  type="button"
                  role="radio"
                  aria-checked={locale === option.code}
                  aria-label={option.label}
                  onClick={() => setLocale(option.code as typeof locale)}
                  className={segment(locale === option.code)}
                >
                  {option.code.toUpperCase()}
                </button>
              ))}
            </span>
          </li>
        </ul>
      </section>

      <button type="button" onClick={onLogout} className={cn(group, row, "tone-red justify-center font-semibold text-[var(--tone-ink)]")}>
        <LogOut className="size-5" aria-hidden />
        {t("web.action.logout")}
      </button>
    </div>
  );
}
