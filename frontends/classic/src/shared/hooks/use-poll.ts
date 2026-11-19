"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useRef } from "react";

/** The longest a poll waits after failures: a minute, or its own period when that is longer. */
const MAX_WAIT_MS = 60_000;

/**
 * How many ticks a poll sits out after `failures` asks in a row were refused:
 * 0, 1, 3, 7, … — the wait doubles each time, up to MAX_WAIT_MS.
 */
export function ticksToSkip(failures: number, ms: number): number {
  if (failures <= 0) return 0;
  const most = Math.max(1, Math.floor(MAX_WAIT_MS / ms));
  return Math.min(2 ** failures, most) - 1;
}

/**
 * Asks again every `ms` — and returns what stops it.
 *
 * Three things every hand-written `setInterval` poll got wrong somewhere:
 *
 *   - a hidden tab asks nothing (a screen left open overnight in a background
 *     tab is not a reason to ask a server anything), and asks at once when the
 *     person comes back to it;
 *   - an ask that is refused (`tick` throws or rejects) is waited out longer
 *     each time rather than repeated at the same pace into a server that is
 *     already struggling; one that succeeds puts the pace back;
 *   - an ask still in flight is not asked again beside itself.
 *
 * It does not ask on start: the caller's own first load does that.
 */
export function startPoll(tick: () => unknown, ms: number): () => void {
  let failures = 0;
  let skip = 0;
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await tick();
      failures = 0;
    } catch {
      failures += 1;
    }
    skip = ticksToSkip(failures, ms);
    running = false;
  };
  const onTick = () => {
    if (document.hidden) return;
    if (skip > 0) skip -= 1;
    else void run();
  };
  const onVisible = () => {
    if (!document.hidden) void run();
  };
  const timer = setInterval(onTick, ms);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

/**
 * `startPoll` for a component: `tick` every `ms` while `active` and mounted.
 * The latest `tick` is the one called, so a new identity does not restart the
 * timer.
 */
export function usePoll(tick: () => unknown, ms: number, active = true): void {
  const latest = useRef(tick);
  useEffect(() => {
    latest.current = tick;
  });
  useEffect(() => (active ? startPoll(() => latest.current(), ms) : undefined), [ms, active]);
}
