"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useRef } from "react";

/**
 * What changed, the moment it does (GET /api/v1/me/live, backend/internal/platform/live): a screen says
 * which topics it shows — the core's "partners", "messages", "notifications", an app's own ("contracts") —
 * and reads again when one comes, as a social app does. Nothing here asks on a timer.
 *
 * One stream for the whole page, opened by the first screen that listens and closed after the last; the
 * browser opens it again by itself after a drop (the server asks for 3 s). Every listener is told to read
 * again when it is back (something may have changed meanwhile), and when the page comes back into view (a
 * phone's browser closes it in the background).
 */
export type LiveTopic = string;

type Listener = { topics: LiveTopic[]; fn: () => void };

const listeners = new Set<Listener>();
let source: EventSource | null = null;
let wasDown = false;
const heard = new Set<string>();

const tell = (topic: LiveTopic) => {
  for (const l of listeners) if (topic === "all" || l.topics.includes(topic)) l.fn();
};

const onVisible = () => {
  if (!document.hidden) tell("all");
};

/** The stream hears a topic once a screen listens for it. */
function hear(topic: string) {
  if (!source || heard.has(topic)) return;
  heard.add(topic);
  source.addEventListener(topic, () => tell(topic));
}

function open() {
  if (source || typeof window === "undefined" || typeof EventSource === "undefined") return;
  source = new EventSource("/api/v1/me/live", { withCredentials: true });
  heard.clear();
  source.onopen = () => {
    if (wasDown) tell("all");
    wasDown = false;
  };
  source.onerror = () => {
    wasDown = true;
  };
  hear("all");
  for (const l of listeners) for (const t of l.topics) hear(t);
  document.addEventListener("visibilitychange", onVisible);
}

function close() {
  source?.close();
  source = null;
  heard.clear();
  document.removeEventListener("visibilitychange", onVisible);
}

/** Outside a hook: `fn` on each of `topics`, until the returned function is called. */
export function onLive(topics: LiveTopic[], fn: () => void): () => void {
  const l: Listener = { topics, fn };
  listeners.add(l);
  open();
  for (const t of topics) hear(t);
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) close();
  };
}

/** Calls `fn` whenever one of `topics` changes (see above). */
export function useLive(topics: LiveTopic[], fn: () => void) {
  const latest = useRef(fn);
  latest.current = fn;
  const key = topics.join(",");
  useEffect(() => onLive(key.split(","), () => latest.current()), [key]);
}

/** A WebRTC signal another party of a conversation sent this user (event "signal", docs/MESSAGES_P2P.md). */
export interface LiveSignal {
  /** The conversation. */
  c: string;
  /** The sender's peer name in it. */
  from: string;
  d: Record<string, unknown>;
}

const signalListeners = new Set<(s: LiveSignal) => void>();
let signalSource: EventSource | null = null;

const onSignalEvent = (e: Event) => {
  let s: LiveSignal;
  try {
    s = JSON.parse((e as MessageEvent<string>).data) as LiveSignal;
  } catch {
    return;
  }
  for (const fn of signalListeners) fn(s);
};

/** `fn` on every signal, until the returned function is called. Shares the page's one stream. */
export function onSignal(fn: (s: LiveSignal) => void): () => void {
  signalListeners.add(fn);
  const stop = onLive(["signal"], () => undefined);
  if (source && signalSource !== source) {
    signalSource = source;
    source.addEventListener("signal", onSignalEvent);
  }
  return () => {
    signalListeners.delete(fn);
    stop();
  };
}
