"use client";

/**
 * «Тохиргоо» on the person's side (/board/settings/…): the board's own menu on the left, and on the
 * right the core's screen for that part, called as it is (the route hands it in). The layout of
 * contract.mn's «Хувийн тохиргоо».
 */

import React from "react";
import { BadgeCheck, Link2, Lock, MonitorDown, UserRound } from "lucide-react";

import { useI18n, type TranslationKey } from "@/shared/i18n";
import { BoardFrame, useAsks } from "./frame";
import { SideMenu } from "./side-menu";

export const ME_PARTS = ["profile", "security", "verify", "integrations", "install"] as const;
export type MePart = (typeof ME_PARTS)[number];

const MENU: [MePart, React.ReactNode, TranslationKey][] = [
  ["profile", <UserRound key="i" />, "board.me.settings.profile"],
  ["security", <Lock key="i" />, "board.me.settings.security"],
  ["verify", <BadgeCheck key="i" />, "board.me.settings.verify"],
  ["integrations", <Link2 key="i" />, "web.settings.tab.integrations"],
  ["install", <MonitorDown key="i" />, "web.action.install_app"],
];

export const mePartHref = (part: MePart) => (part === "profile" ? "/board/settings" : `/board/settings/${part}`);

export function MeSettingsFrame({ part, children }: { part: MePart; children: React.ReactNode }) {
  const { t } = useI18n();
  const asks = useAsks();
  return (
    <BoardFrame side="me" me="" waiting={asks?.length ?? 0} settings>
      <div className="grid items-start gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
        <SideMenu
          label={t("board.person")}
          note={t("board.me.settings.aside")}
          current={part}
          items={MENU.map(([key, icon, label]) => ({ key, href: mePartHref(key), icon, label: t(label) }))}
        />
        <div className="min-w-0">{children}</div>
      </div>
    </BoardFrame>
  );
}
