"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";

/** How often the home reads itself again while it is in front of the person — the bell's own rhythm. */
export const LIVE_MS = 60_000;

/**
 * The reference's «Live Update», made true: `refresh` runs every `ms` while
 * the page is visible, and once more when the person comes back to the tab.
 * A hidden tab asks nothing — a dashboard left open overnight in a background
 * tab is not a reason to poll a ledger.
 *
 * Returns when it last finished and whether it is running now, for the
 * indicator, and `now()` for the indicator's own "refresh now".
 */
export function useLive(refresh: () => Promise<unknown>, ms = LIVE_MS) {
  const [updatedAt, setUpdatedAt] = useState<Date>(() => new Date());
  const [running, setRunning] = useState(false);
  // The latest refresh, without restarting the timer whenever its identity changes.
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);

  const now = useCallback(async () => {
    setRunning(true);
    try {
      await latest.current();
    } finally {
      setRunning(false);
      setUpdatedAt(new Date());
    }
  }, []);

  useEffect(() => {
    const visible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
    const timer = window.setInterval(() => {
      if (visible()) void now();
    }, ms);
    const onVisibility = () => {
      if (visible()) void now();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [ms, now]);

  return { updatedAt, running, now };
}
