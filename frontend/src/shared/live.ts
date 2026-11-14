"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useRef } from "react";

/**
 * What changed, the moment it does (GET /api/v1/me/live, backend/internal/platform/live): a screen says
 * which topics it shows — "partners", "messages", "notifications" — and reads again when one comes, as a
 * social app does, rather than asking on a timer.
 *
 * One stream for the whole page, opened by the first screen that listens and closed after the last. Every
 * listener is also told to read again when the stream comes back after a drop (it may have missed
 * something), and when the page comes back into view (a phone's browser closes it in the background).
 * While the stream is down a listener that asks for it (`fallbackMs`) is asked on that slow timer instead.
 */
export type LiveTopic = "partners" | "messages" | "notifications";

type Listener = { topics: LiveTopic[]; fn: () => void };

const listeners = new Set<Listener>();
let source: EventSource | null = null;
let up = false;
let wasDown = false;

const tell = (topic: LiveTopic | "all") => {
  for (const l of listeners) if (topic === "all" || l.topics.includes(topic)) l.fn();
};

const onVisible = () => {
  if (!document.hidden) tell("all");
};

function open() {
  if (source || typeof window === "undefined" || typeof EventSource === "undefined") return;
  source = new EventSource("/api/v1/me/live", { withCredentials: true });
  source.onopen = () => {
    up = true;
    if (wasDown) tell("all");
    wasDown = false;
  };
  source.onerror = () => {
    up = false;
    wasDown = true;
  };
  for (const topic of ["partners", "messages", "notifications", "all"] as const) {
    source.addEventListener(topic, () => tell(topic));
  }
  document.addEventListener("visibilitychange", onVisible);
}

function close() {
  source?.close();
  source = null;
  up = false;
  document.removeEventListener("visibilitychange", onVisible);
}

/** Whether the stream is open now (a fallback timer asks only while it is not). */
export const liveUp = () => up;

/** Outside a hook: `fn` on each of `topics`, until the returned function is called. */
export function onLive(topics: LiveTopic[], fn: () => void): () => void {
  const l: Listener = { topics, fn };
  listeners.add(l);
  open();
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) close();
  };
}

/** Calls `fn` whenever one of `topics` changes (see above); `fallbackMs` asks on a timer while the stream is down. */
export function useLive(topics: LiveTopic[], fn: () => void, fallbackMs?: number) {
  const latest = useRef(fn);
  latest.current = fn;
  const key = topics.join(",");
  useEffect(() => {
    const stop = onLive(key.split(",") as LiveTopic[], () => latest.current());
    const timer = fallbackMs
      ? setInterval(() => {
          if (!up && !document.hidden) latest.current();
        }, fallbackMs)
      : undefined;
    return () => {
      stop();
      if (timer) clearInterval(timer);
    };
  }, [key, fallbackMs]);
}
