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
 * browser opens it again by itself after a drop (the server asks for 3 s) — but not after an answer that is
 * not a stream (a 502 while the server restarts): then it stays closed, and it is opened here again, waiting
 * longer each time (up to a minute). Every listener is told to read
 * again when it is back (something may have changed meanwhile), and when the page comes back into view (a
 * phone's browser closes it in the background).
 */
export type LiveTopic = string;

type Listener = { topics: LiveTopic[]; fn: () => void };

const listeners = new Set<Listener>();
let source: EventSource | null = null;
let wasDown = false;
const heard = new Set<string>();
// Reopening a stream the browser gave up on: the pending timer and how many tries in a row.
let retry: ReturnType<typeof setTimeout> | null = null;
let retries = 0;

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
  const self = source;
  source.onopen = () => {
    retries = 0;
    if (wasDown) tell("all");
    wasDown = false;
  };
  source.onerror = () => {
    wasDown = true;
    // CONNECTING: the browser tries again by itself. CLOSED: it will not — a new stream, after a pause.
    if (self.readyState !== EventSource.CLOSED || source !== self) return;
    source = null;
    heard.clear();
    attached.clear();
    const delay = Math.min(3000 * 2 ** retries, 60_000);
    retries++;
    retry = setTimeout(() => {
      retry = null;
      if (listeners.size === 0) return;
      open();
      for (const event of dataListeners.keys()) attach(event);
    }, delay);
  };
  hear("all");
  for (const l of listeners) for (const t of l.topics) hear(t);
  document.addEventListener("visibilitychange", onVisible);
}

function close() {
  if (retry) clearTimeout(retry);
  retry = null;
  retries = 0;
  source?.close();
  source = null;
  heard.clear();
  attached.clear();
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

// The events that carry data (signal, typing): their listeners, and the stream each was attached to.
const dataListeners = new Map<string, Set<(s: LiveSignal) => void>>();
const attached = new Map<string, EventSource>();

const onDataEvent = (e: Event) => {
  let s: LiveSignal;
  try {
    s = JSON.parse((e as MessageEvent<string>).data) as LiveSignal;
  } catch {
    return;
  }
  for (const fn of dataListeners.get(e.type) ?? []) fn(s);
};

/** Puts the data listener for `event` on the current stream, once per stream. */
function attach(event: string) {
  if (source && attached.get(event) !== source) {
    attached.set(event, source);
    source.addEventListener(event, onDataEvent);
  }
}

/** `fn` on every `event` that carries data ("signal", "typing"), until the returned function is called. */
export function onLiveData(event: "signal" | "typing", fn: (s: LiveSignal) => void): () => void {
  const set = dataListeners.get(event) ?? new Set();
  dataListeners.set(event, set);
  set.add(fn);
  const stop = onLive([event], () => undefined);
  attach(event);
  return () => {
    set.delete(fn);
    stop();
  };
}

/** `fn` on every WebRTC signal (peer.ts). */
export const onSignal = (fn: (s: LiveSignal) => void) => onLiveData("signal", fn);
