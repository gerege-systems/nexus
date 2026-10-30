/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { DictionaryKey } from "@/shared/i18n";
import type { IntentStatus, Stats } from "@/features/miniapp/api/miniapp-console";

/*
 * The analytics screens' arithmetic, as plain functions a test can hold to
 * the module's rules (analytics.go) without rendering anything.
 *
 * Dates are Ulaanbaatar calendar dates, YYYY-MM-DD, because that is what the
 * module buckets by and what it reads ?from=&to= as. Mongolia has kept UTC+8
 * all year since 2017, so a fixed offset is exact — the same reasoning the
 * module gives for its own fixed zone.
 */

const UB_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The module's window: 30 days unless asked otherwise, never more than 366. */
export const DEFAULT_DAYS = 30;
export const MAX_DAYS = 366;
export const RANGE_PRESETS = [7, 30, 90] as const;

/** Today's date in Ulaanbaatar. */
export function ubToday(now: Date = new Date()): string {
  return new Date(now.getTime() + UB_OFFSET_MS).toISOString().slice(0, 10);
}

function toUTC(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

/** `date` moved by `days` calendar days. */
export function addDays(date: string, days: number): string {
  return new Date(toUTC(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** How many dates from..to holds, both included. */
export function daysInRange(from: string, to: string): number {
  return Math.round((toUTC(to) - toUTC(from)) / DAY_MS) + 1;
}

export interface DateRange {
  from: string;
  to: string;
}

/** The last `days` days, today included — the module's own default for 30. */
export function lastDays(days: number = DEFAULT_DAYS, now: Date = new Date()): DateRange {
  const to = ubToday(now);
  return { from: addDays(to, -(days - 1)), to };
}

/** Which preset a range is, if it is one that ends today. */
export function presetOf(range: DateRange, now: Date = new Date()): number | null {
  if (range.to !== ubToday(now)) return null;
  const n = daysInRange(range.from, range.to);
  return (RANGE_PRESETS as readonly number[]).includes(n) ? n : null;
}

function validDate(value: string): boolean {
  return DATE_RE.test(value) && !Number.isNaN(toUTC(value)) && new Date(toUTC(value)).toISOString().startsWith(value);
}

/** What is wrong with a range before the server is asked, or null. The module's own checks, in the same order. */
export function rangeError(range: DateRange): DictionaryKey | null {
  if (!validDate(range.from) || !validDate(range.to)) return "miniapp.analytics.error_date";
  if (range.from > range.to) return "miniapp.analytics.error_order";
  if (daysInRange(range.from, range.to) > MAX_DAYS) return "miniapp.analytics.error_long";
  return null;
}

/** The statuses that mean the money was taken: succeeded, and refunded in part or whole afterwards. */
export const PAID_STATUSES: readonly IntentStatus[] = ["succeeded", "partially_refunded", "refunded"];

const count = (stats: Stats, statuses: readonly IntentStatus[]) =>
  statuses.reduce((sum, status) => sum + (stats.payments?.[status] ?? 0), 0);

/** Intents created in the range, whatever became of them. */
export function paymentsCreated(stats: Stats): number {
  return Object.values(stats.payments ?? {}).reduce<number>((sum, n) => sum + (n ?? 0), 0);
}

/** Intents created in the range whose money was taken. */
export function paymentsPaid(stats: Stats): number {
  return count(stats, PAID_STATUSES);
}

/** Captured minus refunded, MNT. */
export function netAmount(stats: Stats): number {
  return (stats.captured_amount ?? 0) - (stats.refunded_amount ?? 0);
}

/** An all-zero set of counters. */
export function emptyStats(): Stats {
  return { launches: 0, unique_persons: 0, consents_granted: 0, consents_revoked: 0, payments: {}, captured_amount: 0, refunded_amount: 0 };
}

/**
 * Several apps' totals added up — the organisation's overview. Unique persons
 * is a sum of per-app counts, so a person who opened two apps counts twice;
 * the screen labels it as such rather than pretending it is distinct people.
 */
export function sumStats(list: readonly Stats[]): Stats {
  const out = emptyStats();
  const payments: Partial<Record<IntentStatus, number>> = {};
  for (const s of list) {
    out.launches += s.launches ?? 0;
    out.unique_persons += s.unique_persons ?? 0;
    out.consents_granted += s.consents_granted ?? 0;
    out.consents_revoked += s.consents_revoked ?? 0;
    out.captured_amount += s.captured_amount ?? 0;
    out.refunded_amount += s.refunded_amount ?? 0;
    for (const [status, n] of Object.entries(s.payments ?? {}) as [IntentStatus, number | undefined][]) {
      payments[status] = (payments[status] ?? 0) + (n ?? 0);
    }
  }
  return { ...out, payments };
}

/** The three lines the chart draws, one point per day, x as MM-DD. */
export interface DailySeries {
  launches: { x: string; y: number }[];
  persons: { x: string; y: number }[];
  paid: { x: string; y: number }[];
}

export function dailySeries(days: readonly Stats[]): DailySeries {
  const x = (s: Stats) => (s.date ?? "").slice(5);
  return {
    launches: days.map((s) => ({ x: x(s), y: s.launches ?? 0 })),
    persons: days.map((s) => ({ x: x(s), y: s.unique_persons ?? 0 })),
    paid: days.map((s) => ({ x: x(s), y: paymentsPaid(s) })),
  };
}

/** Whether a range had anything at all to draw. */
export function hasActivity(stats: Stats): boolean {
  return stats.launches > 0 || stats.consents_granted > 0 || stats.consents_revoked > 0 || paymentsCreated(stats) > 0;
}
