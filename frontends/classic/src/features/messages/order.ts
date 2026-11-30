/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The thread's order: which message goes where, and which run together as one burst.

import type { Message } from "./api";

const GROUP_MS = 5 * 60 * 1000;

/** A message on screen: the server's, or one of mine still on its way (pending) or refused (failed). */
export type Item = Message & { pending?: boolean; failed?: string };

// created_at is RFC3339 with the fraction's trailing zeros trimmed, so pad it to
// compare as text at the server's precision (Date keeps only milliseconds).
export const stampKey = (at: string) => {
  const [whole, fraction = ""] = at.replace(/Z$/, "").split(".");
  return `${whole}.${fraction.padEnd(9, "0")}`;
};
// What is still mine alone (pending, failed) stays at the bottom: its time is this device's clock.
const local = (m: Item) => (m.pending || m.failed ? 1 : 0);
const byOrder = (a: Item, b: Item) =>
  local(a) - local(b) || stampKey(a.created_at).localeCompare(stampKey(b.created_at)) || a.id.localeCompare(b.id);

/** Adds what is not on screen yet, by id (a poll and a send can both bring the same message back), in the server's order. */
export function merge(items: Item[], incoming: Message[]): Item[] {
  const seen = new Set(items.map((m) => m.id));
  return [...items, ...incoming.filter((m) => !seen.has(m.id))].sort(byOrder);
}

// Same sender within five minutes reads as one burst.
export const together = (a: Item | undefined, b: Item | undefined) =>
  !!a && !!b && a.sender_id === b.sender_id && Math.abs(Date.parse(b.created_at) - Date.parse(a.created_at)) <= GROUP_MS;
