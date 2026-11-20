/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An audit entry's mark, as every trail draws it: the organisation's
// (portals/org/organisation/activity-row) and the person's (portals/me/home/cards).

import React from "react";
import { Activity, LayoutGrid, LogIn, Pencil, ShieldCheck, UserPlus, X } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { KIND_TONE, activityKind, isNegative, type ActivityKind } from "@/shared/org-profile";
import type { Tone } from "@/shared/tones";

const KIND_ICON: Record<ActivityKind, React.ReactNode> = {
  app: <LayoutGrid />,
  members: <UserPlus />,
  access: <ShieldCheck />,
  profile: <Pencil />,
  auth: <LogIn />,
  other: <Activity />,
};

/** An action's tone: its kind's, red where something was taken away. */
export const toneOf = (action: string): Tone => (isNegative(action) ? "red" : KIND_TONE[activityKind(action)]);

/** An action's mark: its kind's icon on its kind's wash, a cross where something was taken away. */
export function ActivityGlyph({ action }: { action: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-[18px]",
        `tone-${toneOf(action)}`,
      )}
    >
      {isNegative(action) ? <X /> : KIND_ICON[activityKind(action)]}
    </span>
  );
}
