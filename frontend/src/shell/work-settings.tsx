"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React from "react";
import Link from "next/link";
import { cn, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@gerege-systems/ui";
import { LOCALES, useI18n } from "@/shared/i18n";
import { ColorMode, useTheme } from "@/shell/theme";

const MODES: { value: ColorMode; key: string }[] = [
  { value: "light", key: "work.settings.light" },
  { value: "dark", key: "work.settings.dark" },
  { value: "system", key: "work.settings.system" },
];

/**
 * «Work»'s settings window: the language and the colour mode here, the rest of
 * the account at /account/settings.
 */
export function WorkSettings({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t, locale, setLocale, availableLocales } = useI18n();
  const theme = useTheme();
  const offered = LOCALES.filter((option) => availableLocales.includes(option.code));
  const pill = (on: boolean) =>
    cn(
      "inline-flex h-8 items-center rounded-[8px] px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
      on ? "bg-surface font-semibold text-foreground shadow-[0_1px_2px_rgba(15,26,74,0.08)]" : "text-muted hover:text-foreground",
    );
  const row = "flex flex-wrap items-center gap-3 border-t border-line py-4 first:border-t-0";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{t("work.settings.title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("work.settings.account_d")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col">
          <div className={row}>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{t("work.settings.language")}</div>
              <div className="text-[13px] text-muted">{t("work.settings.language_d")}</div>
            </div>
            <div
              role="radiogroup"
              aria-label={t("work.settings.language")}
              className="flex gap-0.5 rounded-[10px] bg-background-muted p-[3px]"
            >
              {offered.map((option) => (
                <button
                  key={option.code}
                  type="button"
                  role="radio"
                  aria-checked={locale === option.code}
                  onClick={() => setLocale(option.code)}
                  className={pill(locale === option.code)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className={row}>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{t("work.settings.theme")}</div>
              <div className="text-[13px] text-muted">{t("work.settings.theme_d")}</div>
            </div>
            <div
              role="radiogroup"
              aria-label={t("work.settings.theme")}
              className="flex gap-0.5 rounded-[10px] bg-background-muted p-[3px]"
            >
              {MODES.map(({ value, key }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={theme.mode === value}
                  onClick={() => theme.updateTheme({ mode: value })}
                  className={pill(theme.mode === value)}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </div>
          <div className={row}>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{t("work.settings.account")}</div>
              <div className="text-[13px] text-muted">{t("work.settings.account_d")}</div>
            </div>
            <Link
              href="/account/settings"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-[34px] items-center rounded-[8px] border border-line px-3 text-[13px] font-semibold text-foreground no-underline hover:bg-background-muted"
            >
              {t("work.settings.open")}
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
