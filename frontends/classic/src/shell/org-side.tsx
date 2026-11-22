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

import { SideFacts, SideHead } from "@/shared/board-side";
import { useI18n } from "@/shared/i18n";
import { initialsOf } from "@/shell/account-menu";

export function OrgSide({
  name,
  role,
  members,
  rows,
}: {
  name: string;
  role: string;
  members: number | null;
  /** «Удирдлага»'s first rows, each a way there. */
  rows: { href: string; label: string; icon: React.ReactNode }[];
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col">
      <SideHead title={t("board.side.org_title")} sub={t("board.side.glance")} />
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
