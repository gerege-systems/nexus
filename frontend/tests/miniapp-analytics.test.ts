/**
 * The analytics screens' arithmetic (src/features/miniapp/analytics.ts) and the
 * sandbox's rules (src/features/miniapp/sandbox.ts), against the module's own
 * (analytics.go: Ulaanbaatar dates, ≤ 366 days; payments.go testOutcome:
 * …01 declines, …02 cancels).
 */
import { describe, expect, test } from "vitest";
import type { Stats } from "@/features/miniapp/api/miniapp-console";
import {
  addDays,
  dailySeries,
  daysInRange,
  emptyStats,
  hasActivity,
  lastDays,
  netAmount,
  paymentsCreated,
  paymentsPaid,
  presetOf,
  rangeError,
  sumStats,
  ubToday,
} from "@/features/miniapp/analytics";
import { amountOk, parseAmount, prettyPayload, testOutcome } from "@/features/miniapp/sandbox";

const day = (date: string, patch: Partial<Stats> = {}): Stats => ({ ...emptyStats(), date, ...patch });

describe("Ulaanbaatar dates", () => {
  test("today is Ulaanbaatar's, not the browser's or UTC's", () => {
    // 17:30 UTC is already 01:30 the next morning in Ulaanbaatar.
    expect(ubToday(new Date("2026-10-21T17:30:00Z"))).toBe("2026-10-22");
    expect(ubToday(new Date("2026-10-21T15:59:00Z"))).toBe("2026-10-21");
  });

  test("the default range is the last 30 days, today included", () => {
    const now = new Date("2026-10-22T04:00:00Z");
    expect(lastDays(30, now)).toEqual({ from: "2026-09-23", to: "2026-10-22" });
    expect(daysInRange("2026-09-23", "2026-10-22")).toBe(30);
    expect(presetOf(lastDays(7, now), now)).toBe(7);
    expect(presetOf({ from: "2026-10-01", to: "2026-10-05" }, now)).toBeNull();
  });

  test("days are added across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
  });

  test("a range the module would refuse is caught first, with the module's reasons", () => {
    expect(rangeError({ from: "2026-10-01", to: "2026-10-22" })).toBeNull();
    expect(rangeError({ from: "2026-13-01", to: "2026-10-22" })).toBe("miniapp.analytics.error_date");
    expect(rangeError({ from: "", to: "2026-10-22" })).toBe("miniapp.analytics.error_date");
    expect(rangeError({ from: "2026-10-23", to: "2026-10-22" })).toBe("miniapp.analytics.error_order");
    expect(rangeError({ from: "2025-10-21", to: "2026-10-22" })).toBe("miniapp.analytics.error_long");
    expect(rangeError({ from: "2025-10-22", to: "2026-10-22" })).toBeNull(); // 366 days
  });
});

describe("counting", () => {
  const stats = day("2026-10-22", {
    launches: 12,
    unique_persons: 5,
    payments: { succeeded: 3, refunded: 1, partially_refunded: 1, failed: 2, canceled: 1 },
    captured_amount: 50_000,
    refunded_amount: 12_000,
  });

  test("paid is what was captured, refunded or not; created is everything", () => {
    expect(paymentsPaid(stats)).toBe(5);
    expect(paymentsCreated(stats)).toBe(8);
    expect(netAmount(stats)).toBe(38_000);
    expect(hasActivity(stats)).toBe(true);
    expect(hasActivity(emptyStats())).toBe(false);
  });

  test("an organisation's totals add every app's counters, statuses included", () => {
    const total = sumStats([
      stats,
      day("x", { launches: 3, unique_persons: 2, consents_granted: 4, payments: { succeeded: 1 }, captured_amount: 1_000 }),
    ]);
    expect(total).toMatchObject({ launches: 15, unique_persons: 7, consents_granted: 4, captured_amount: 51_000, refunded_amount: 12_000 });
    expect(total.payments).toEqual({ succeeded: 4, refunded: 1, partially_refunded: 1, failed: 2, canceled: 1 });
    expect(sumStats([])).toEqual(emptyStats());
  });

  test("the chart has one point per day for each of its three lines", () => {
    const series = dailySeries([day("2026-10-21", { launches: 2, unique_persons: 1 }), stats]);
    expect(series.launches).toEqual([
      { x: "10-21", y: 2 },
      { x: "10-22", y: 12 },
    ]);
    expect(series.persons.map((p) => p.y)).toEqual([1, 5]);
    expect(series.paid.map((p) => p.y)).toEqual([0, 5]);
  });
});

describe("the sandbox", () => {
  test("OMAS test amounts: …01 declines, …02 cancels, a manual intent waits, the rest succeed", () => {
    expect(testOutcome(10_001)).toBe("fails");
    expect(testOutcome(10_002)).toBe("cancels");
    expect(testOutcome(10_102)).toBe("cancels");
    expect(testOutcome(10_000)).toBe("succeeds");
    expect(testOutcome(10_000, "manual")).toBe("waits_capture");
    // The amount decides before the capture method does.
    expect(testOutcome(5_001, "manual")).toBe("fails");
  });

  test("amounts are whole tögrög between the module's bounds, typed with or without separators", () => {
    expect(parseAmount("10,000")).toBe(10_000);
    expect(parseAmount(" 25 000₮ ")).toBe(25_000);
    expect(parseAmount("10.5")).toBeNaN();
    expect(parseAmount("-100")).toBeNaN();
    expect(amountOk(100)).toBe(true);
    expect(amountOk(99)).toBe(false);
    expect(amountOk(50_000_001)).toBe(false);
  });

  test("a payload is shown indented, and text that is not JSON as it is", () => {
    expect(prettyPayload({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(prettyPayload('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(prettyPayload("not json")).toBe("not json");
    expect(prettyPayload(null)).toBe("");
  });
});
