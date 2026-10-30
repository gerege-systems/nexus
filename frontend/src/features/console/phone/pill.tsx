/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { ReactNode } from "react";
import { cn } from "@gerege-systems/ui";

export type PillTone = "teal" | "amber" | "red" | "slate";

/** The prototype's status pill: a dot and a word on its tone's wash. */
export function Pill({ tone, small, children }: { tone: PillTone; small?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center rounded-full bg-[var(--tone-soft)] font-bold whitespace-nowrap text-[var(--tone-ink)]",
        small ? "gap-[5px] px-[9px] py-1 text-[11px]" : "gap-1.5 px-2.5 py-1 text-xs",
        `tone-${tone}`,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-[var(--tone-fg)]" />
      {children}
    </span>
  );
}
