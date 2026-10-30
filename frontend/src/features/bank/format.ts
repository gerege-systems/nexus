/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { formatMoney } from "@/shared/datetime";
import type { WalletTransaction } from "@/features/bank/api";

/** What a hidden amount shows: the same width whatever the figure, so hiding it reveals nothing. */
export const HIDDEN = "••••••";

export function money(amount: number, hidden = false, currency = "MNT"): string {
  return hidden ? HIDDEN : formatMoney(amount, currency);
}

/**
 * The change from `previous` to `current` as a percentage, or null when there
 * is nothing honest to say: no previous figure to compare with. "+∞%" is not a
 * number a person can use, and a first month is not a 100% rise.
 */
export function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

/** `+12.4%`, `−5.3%`, `0%` — one decimal below a hundred, whole numbers from there. */
export function formatPercent(value: number): string {
  const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  if (rounded === 0) return "0%";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)}%`;
}

/** A debit is what left: the amount and the fee on top of it, as the summary counts it. */
export function signedAmount(tx: WalletTransaction): number {
  return tx.direction === "credit" ? tx.amount : -(tx.amount + tx.fee);
}

/** `MN12 3456 7890 1234 5678 90` — grouped in fours, as it is printed on a card. */
export function groupIban(iban: string): string {
  return iban
    .replace(/\s+/g, "")
    .replace(/(.{4})/g, "$1 ")
    .trim();
}

/** `100 10 123456 7` — the 12-digit number in its own parts (branch, sector, serial, check). */
export function groupAccountNumber(number: string): string {
  const digits = number.replace(/\D/g, "");
  return digits.length === 12 ? `${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 11)} ${digits.slice(11)}` : number;
}

/** A recipient as typed: an IBAN (MN + 18 digits) or a 12-digit account number, spaces ignored. */
export function normaliseRecipient(input: string): string {
  return input.replace(/\s+/g, "").toUpperCase();
}

export function looksLikeRecipient(input: string): boolean {
  const value = normaliseRecipient(input);
  return /^MN\d{18}$/.test(value) || /^\d{12}$/.test(value);
}

/**
 * Per-day totals of what moved through an account over the last `days` days,
 * oldest first, ending today (Ulaanbaatar). Drawn as the balance card's bars:
 * how busy each day was, not which way the money went — the badge beside it
 * already says that.
 */
export function dailyActivity(transactions: WalletTransaction[], days = 14, now = new Date()): number[] {
  const dayKey = (value: Date) => value.toLocaleDateString("en-CA", { timeZone: "Asia/Ulaanbaatar" });
  const buckets = new Map<string, number>();
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(new Date(now.getTime() - i * 86_400_000));
    keys.push(key);
    buckets.set(key, 0);
  }
  for (const tx of transactions) {
    const key = dayKey(new Date(tx.created_at));
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + tx.amount + tx.fee);
  }
  return keys.map((key) => buckets.get(key) || 0);
}

/** A new key for one attempt at a transfer. 36 characters, well inside the 8–128 the route accepts. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Old browsers: not cryptographic, and does not need to be — it only has to
  // be unlikely to repeat for one person.
  return `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
