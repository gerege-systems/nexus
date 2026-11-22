/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's own bar sections and their screens (shell/layout): «Нүүр» › Тойм, Тайлан; «Харилцагчид» ›
// the conversations, notifications, what AI sent; «Үйлчилгээ» › all services and the apps' own.

import type { TranslationKey } from "@/shared/i18n";
import { withOrgId } from "@/shared/org-path";

/** The organisation's own sections' screens, by the bar's section (its top row's id): the panel lists the chosen one's. */
export function orgSectionScreens(
  slug: string | undefined,
  t: (key: TranslationKey) => string,
  menus: { place?: string; path?: string; label: string; icon: string }[],
): Record<string, { label: string; path: string; icon: string }[]> {
  return {
    platform_dashboard: [
      { label: t("board.dash.home"), path: withOrgId(slug, "/org/dashboard"), icon: "layout-dashboard" },
      { label: t("board.report"), path: withOrgId(slug, "/org/reports"), icon: "chart-column" },
    ],
    platform_messages: [
      { label: t("messages.view.chat"), path: withOrgId(slug, "/org/messages"), icon: "message-circle" },
      { label: t("web.notifications.title"), path: withOrgId(slug, "/org/messages/notifications"), icon: "bell" },
      { label: t("home.received.title"), path: withOrgId(slug, "/org/messages/received"), icon: "inbox" },
    ],
    platform_services: [
      { label: t("board.services.all"), path: withOrgId(slug, "/org/services"), icon: "layout-grid" },
      // The apps' own service screens (place "services"), each a row.
      ...menus.filter((m) => m.place === "services" && m.path).map((m) => ({ label: m.label, path: m.path!, icon: m.icon })),
    ],
  };
}

/** A section's line under its name at the left menu's head (shell/layout's MenuHead): «Удирдлага»'s and the rest. */
export function sectionNote(id: string, t: (key: TranslationKey) => string): string | undefined {
  const key = (
    {
      platform_dashboard: "board.note.home_org",
      platform_messages: "board.note.messages",
      platform_services: "board.note.services",
      manage: "board.note.manage",
    } as Record<string, TranslationKey>
  )[id];
  return key ? t(key) : undefined;
}
