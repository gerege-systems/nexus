// @vitest-environment node
import { expect, test } from "vitest";
import {
  dailyActivity,
  formatPercent,
  groupAccountNumber,
  groupIban,
  looksLikeRecipient,
  percentChange,
  signedAmount,
} from "@/features/bank/format";

test("a change against nothing is not a number anybody can use", () => {
  expect(percentChange(100, 0)).toBeNull();
  expect(percentChange(125, 100)).toBe(25);
  expect(percentChange(-50, 100)).toBe(-150);
  expect(percentChange(50, -100)).toBe(150);
});

test("percentages read like a bank's", () => {
  expect(formatPercent(12.44)).toBe("+12.4%");
  expect(formatPercent(-5.26)).toBe("−5.3%");
  expect(formatPercent(25.44)).toBe("+25.4%");
  expect(formatPercent(150.4)).toBe("+150%");
  expect(formatPercent(0.01)).toBe("0%");
});

test("a debit counts its fee", () => {
  const base = {
    id: "t",
    entry_id: "e",
    reference: "r",
    kind: "transfer",
    balance_after: 0,
    description: "",
    counterparty: null,
    created_at: "",
  };
  expect(signedAmount({ ...base, direction: "debit", amount: 1000, fee: 100 })).toBe(-1100);
  expect(signedAmount({ ...base, direction: "credit", amount: 1000, fee: 0 })).toBe(1000);
});

test("numbers are grouped as printed, recipients recognised as typed", () => {
  expect(groupIban("MN120001000100101234")).toBe("MN12 0001 0001 0010 1234");
  expect(groupAccountNumber("100101234567")).toBe("100 10 123456 7");
  expect(looksLikeRecipient("mn12 0001 0001 0010 1234")).toBe(true);
  expect(looksLikeRecipient("1001 0123 4567")).toBe(true);
  expect(looksLikeRecipient("12345")).toBe(false);
});

test("activity is bucketed by Ulaanbaatar day, ending today", () => {
  const now = new Date("2026-10-22T04:00:00Z"); // 12:00 in Ulaanbaatar
  const tx = (at: string, amount: number) => ({
    id: at,
    entry_id: "",
    reference: "",
    kind: "",
    direction: "credit" as const,
    amount,
    fee: 0,
    balance_after: 0,
    description: "",
    counterparty: null,
    created_at: at,
  });
  const bars = dailyActivity([tx("2026-10-22T01:00:00Z", 300), tx("2026-10-21T17:00:00Z", 200), tx("2026-10-21T15:00:00Z", 50)], 3, now);
  // 21T17:00Z is 01:00 on the 22nd in Ulaanbaatar; 21T15:00Z is still the 21st.
  expect(bars).toEqual([0, 50, 500]);
});
