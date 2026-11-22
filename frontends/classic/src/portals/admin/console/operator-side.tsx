"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's right column while a screen picks nothing (./console): who is signed in, and the way to their
// profile — as an organisation's shows the organisation (shell/org-side) and a person's board their account.

import Link from "next/link";
import { ChevronRight, CircleUser } from "lucide-react";

import { SideFacts, SideHead } from "@/shared/board-side";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { initialsOf } from "@/shell/account-menu";

export function OperatorSide({ name, email, role }: { name: string; email: string; role: string }) {
  const { t } = useI18n();
  // The console dictionary (shared/i18n/addons/cp) is registered with the console, not typed with the core.
  const k = (key: string) => t(key as TranslationKey);
  return (
    <div className="flex flex-col">
      <SideHead title={k("cp.section.profile")} sub={t("board.side.glance")} />
      <div className="flex items-center gap-3 px-6 py-5">
        <span aria-hidden className="initials grid size-12 shrink-0 place-items-center text-base">
          {initialsOf(name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <b className="truncate text-base text-foreground">{name}</b>
          <small className="truncate text-xs text-subtle">{email}</small>
        </span>
      </div>
      <div className="px-6">
        <SideFacts rows={[[k("cp.field.role"), role]]} />
      </div>
      <Link href="/cp/profile" className="mt-2 flex items-center gap-3 border-y border-line px-6 py-3 text-sm hover:bg-background-subtle">
        <CircleUser aria-hidden className="size-4 text-subtle" />
        <span className="flex-1 text-foreground">{k("cp.section.profile")}</span>
        <ChevronRight aria-hidden className="size-4 text-subtle" />
      </Link>
    </div>
  );
}
