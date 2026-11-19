"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * An app's count on its menu row and rail tile (MenuDefinition.Badge): an API
 * path on this site that answers {count}. Only rows the server sent are read,
 * so an app that is not installed never is. docs/MODULES.md, «Цэсний badge».
 */

import { useEffect, useState } from "react";
import { request } from "@/shared/api/request";
import { onLive } from "@/shared/live";

/** Each distinct badge path's count, read now and again as what it counts changes (shared/live). */
export function useBadgeCounts(badges: readonly (string | undefined)[]): Record<string, number> {
  const key = [...new Set(badges.filter(Boolean))].sort().join("\n");
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const tick = () => {
      if (document.hidden) return;
      for (const badge of key.split("\n")) {
        // The server vets badges; never send the session to anything but our own API.
        if (!badge.startsWith("/api/")) continue;
        request<{ count?: number }>(badge, { base: "" })
          .then((body) => alive && setCounts((c) => ({ ...c, [badge]: Number(body?.count) || 0 })))
          // A badge is a hint: an app that is down costs its count, not the menu.
          .catch(() => {});
      }
    };
    tick();
    // Read again the moment anything a count is made of changes (shared/live), and on coming back into view.
    const stop = onLive(["notifications", "messages", "partners", "contracts"], tick);
    return () => {
      alive = false;
      stop();
    };
  }, [key]);
  return counts;
}

/** The count as a pill; nothing at zero, 99+ past 99. */
export function CountBadge({ count, className = "" }: { count?: number; className?: string }) {
  if (!count || count <= 0) return null;
  return (
    <span
      className={`grid h-4 min-w-4 place-items-center rounded-full bg-danger-solid px-[3px] text-[10px] font-bold text-on-danger ${className}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
