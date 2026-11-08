"use client";

/**
 * «Тохиргоо» on the person's side (/board/settings/…): the board's own menu on the left, and on the
 * right the core's screen for that part, called as it is (the route hands it in). The layout of
 * contract.mn's «Хувийн тохиргоо».
 */

import React from "react";
import Link from "next/link";
import { BadgeCheck, Link2, Lock, UserRound } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { useI18n, type TranslationKey } from "@/shared/i18n";
import { BoardFrame, useAsks } from "./frame";

export const ME_PARTS = ["profile", "security", "verify", "integrations"] as const;
export type MePart = (typeof ME_PARTS)[number];

const MENU: [MePart, React.ReactNode, TranslationKey][] = [
  ["profile", <UserRound key="i" />, "board.me.settings.profile"],
  ["security", <Lock key="i" />, "board.me.settings.security"],
  ["verify", <BadgeCheck key="i" />, "board.me.settings.verify"],
  ["integrations", <Link2 key="i" />, "web.settings.tab.integrations"],
];

export const mePartHref = (part: MePart) => (part === "profile" ? "/board/settings" : `/board/settings/${part}`);

export function MeSettingsFrame({ part, children }: { part: MePart; children: React.ReactNode }) {
  const { t } = useI18n();
  const asks = useAsks();
  return (
    <BoardFrame side="me" me="" waiting={asks?.length ?? 0} settings>
      <div className="grid items-start gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label={t("board.settings")} className="flex flex-col gap-1 lg:sticky lg:top-6">
          <span className="px-3 pb-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase">{t("board.person")}</span>
          {MENU.map(([key, icon, label]) => (
            <Link
              key={key}
              href={mePartHref(key)}
              aria-current={part === key ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-[10px] px-3 text-[14.5px] [&>svg]:size-4",
                part === key
                  ? "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] font-bold text-foreground"
                  : "font-semibold text-foreground/80 hover:bg-surface-hover",
              )}
            >
              {icon}
              {t(label)}
            </Link>
          ))}
          <p className="m-0 mt-4 rounded-xl bg-surface-hover p-3 text-[12.5px] leading-normal text-subtle">
            {t("board.me.settings.aside")}
          </p>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </BoardFrame>
  );
}
