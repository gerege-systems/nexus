"use client";

/**
 * «Самбар»'s own menu: the board's first section holds the overview and the report together (one
 * tab in the bar, frame.tsx), with this menu on the left to move between them.
 */

import React from "react";
import { ChartColumn, LayoutDashboard } from "lucide-react";

import { useI18n } from "@/shared/i18n";
import { SideMenu, type SideItem } from "./side-menu";

export type DashPart = "home" | "report";

export function DashMenu({ side, current }: { side: "me" | "org"; current: DashPart }) {
  const { t } = useI18n();
  const items: SideItem[] = [
    { key: "home", href: side === "org" ? "/board/org" : "/board", icon: <LayoutDashboard />, label: t("board.dash.home") },
    { key: "report", href: side === "org" ? "/board/org/overview" : "/board/report", icon: <ChartColumn />, label: t("board.report") },
  ];
  return <SideMenu label={t("board.home")} note={t("board.report.note")} current={current} items={items} />;
}
