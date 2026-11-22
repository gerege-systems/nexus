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

export function DashMenu({ current }: { current: DashPart }) {
  const { t } = useI18n();
  const items: SideItem[] = [
    { key: "home", href: "/account/dashboard", icon: <LayoutDashboard />, label: t("board.dash.home") },
    { key: "report", href: "/account/report", icon: <ChartColumn />, label: t("board.report") },
  ];
  return <SideMenu label={t("board.home")} sub={t("board.note.home_me")} current={current} items={items} />;
}
