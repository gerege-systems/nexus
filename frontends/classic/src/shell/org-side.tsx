"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The right column of an organisation's screen that picks nothing (shell/layout): the organisation at a glance —
// who it is, one's role, how many are in it — and the way to its management, as a person's board has their account
// (portals/me/board/side-default). A screen that picks something draws its own panel over it (shared/board-side).

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { SideFacts, SideHead, SideNote } from "@/shared/board-side";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { withOrgId } from "@/shared/org-path";
import { initialsOf } from "@/shell/account-menu";

export function OrgSide({
  title,
  sub,
  note,
  name,
  role,
  members,
  rows,
}: {
  /** The screen chosen in the panel, and its section: the column follows it. */
  title: string;
  sub?: string;
  /** What the screen is for. */
  note?: string;
  name: string;
  role: string;
  members: number | null;
  /** «Удирдлага»'s first rows, each a way there. */
  rows: { href: string; label: string; icon: React.ReactNode }[];
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col">
      <SideHead title={title || t("board.side.org_title")} sub={sub ?? t("board.side.glance")} />
      {note ? (
        <div className="px-6 pt-5">
          <SideNote>{note}</SideNote>
        </div>
      ) : null}
      <div className="flex items-center gap-3 px-6 py-5">
        <span aria-hidden className="initials grid size-12 shrink-0 place-items-center text-base">
          {initialsOf(name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <b className="truncate text-base text-foreground">{name}</b>
          {role ? <small className="truncate text-xs text-subtle">{role}</small> : null}
        </span>
      </div>
      <div className="px-6">
        <SideFacts rows={[[t("board.side.members"), members === null ? "…" : String(members)]]} />
      </div>
      <ul className="m-0 mt-2 flex list-none flex-col border-t border-line p-0">
        {rows.map((r) => (
          <li key={r.href} className="border-b border-line">
            <Link href={r.href} className="flex items-center gap-3 px-6 py-3 text-sm hover:bg-background-subtle">
              <span className="text-subtle [&>svg]:size-4">{r.icon}</span>
              <span className="flex-1 text-foreground">{r.label}</span>
              <ChevronRight aria-hidden className="size-4 text-subtle" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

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
      { label: t("messages.view.title"), path: withOrgId(slug, "/org/messages"), icon: "message-circle" },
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

/** What each of an organisation's screens is for, said in the right column under its name (OrgSide). */
const SCREEN_NOTES: [RegExp, TranslationKey][] = [
  [/\/dashboard$/, "board.side.note.dashboard"],
  [/\/reports$/, "board.side.note.reports"],
  [/\/org\/[^/]+\/services$/, "board.side.note.services"],
  [/\/settings\/general$/, "board.side.note.general"],
  [/\/settings\/members$/, "board.side.note.members"],
  [/\/settings\/join$/, "board.side.note.join"],
  [/\/settings\/services$/, "board.side.note.service_access"],
  [/\/settings\/access$/, "board.side.note.access"],
  [/\/settings\/integrations$/, "board.side.note.integrations"],
  [/\/settings\/storage$/, "board.side.note.storage"],
  [/\/settings\/plan$/, "board.side.note.plan"],
  [/\/settings\/api$/, "board.side.note.api"],
  [/^\/apps$/, "board.side.note.store"],
];

/** The note for the screen at `pathname`; an app's screen says it is one. */
export function screenNoteFor(pathname: string, inApp: boolean): TranslationKey | undefined {
  return SCREEN_NOTES.find(([pattern]) => pattern.test(pathname))?.[1] ?? (inApp ? "board.side.note.app" : undefined);
}
