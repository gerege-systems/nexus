/**
 * The money screens' rules (src/features/miniapp/payments/model.ts) held to the
 * module's: which action is offered in which state (payments.go cancel,
 * merchant_http.go unclaim, dashboard.go handleDevRefund), what the filter
 * form sends, when a refund will ask for a fresh sign-in, and who an actor is
 * — never more than a kind for the person who paid.
 */
import { expect, test } from "vitest";
import type { DashPayment } from "@/features/miniapp/api/miniapp-payments";
import {
  EMPTY_FILTER,
  STEP_UP_AMOUNT,
  actionsFor,
  activeFilters,
  actorKind,
  environmentOf,
  filterError,
  needsStepUp,
  refundAmountOf,
  sectionPath,
  toPaymentFilter,
  validateRefund,
  withParam,
} from "@/features/miniapp/payments/model";

const PAID: DashPayment = {
  id: "pi_aaaaaaaaaaaaaaaaaaaaaaaa",
  object: "payment_intent",
  status: "succeeded",
  amount: 25_000,
  currency: "MNT",
  description: "Кофе",
  reference: "order-1",
  user_ref: "pref_1",
  livemode: true,
  capture_method: "automatic",
  refunded_amount: 0,
  fee: null,
  net: null,
  failure_code: null,
  expires_at: "2026-10-27T03:00:00Z",
  capture_before: null,
  confirmed_at: "2026-10-27T02:00:00Z",
  created_at: "2026-10-27T01:59:00Z",
  metadata: {},
  presentment: "app",
  terminal: null,
  sub_merchant: null,
  return_url: null,
  claimed_at: null,
  min_age: null,
  capture_within: null,
  app_id: "a1",
  app_slug: "shop",
  terminal_label: null,
  sub_merchant_name: null,
};

test("each state offers only what the module would do", () => {
  expect(actionsFor(PAID)).toEqual(["refund"]);
  expect(actionsFor({ ...PAID, status: "partially_refunded", refunded_amount: 5_000 })).toEqual(["refund"]);
  // Nothing left to give back.
  expect(actionsFor({ ...PAID, status: "partially_refunded", refunded_amount: 25_000 })).toEqual([]);
  expect(actionsFor({ ...PAID, status: "refunded", refunded_amount: 25_000 })).toEqual([]);
  // A hold: take it or let it go.
  expect(actionsFor({ ...PAID, status: "requires_capture", capture_method: "manual" })).toEqual(["capture", "cancel"]);
  // Unpaid, and failed (payable again): it can be ended.
  expect(actionsFor({ ...PAID, status: "requires_confirmation", confirmed_at: null })).toEqual(["cancel"]);
  expect(actionsFor({ ...PAID, status: "failed" })).toEqual(["cancel"]);
  // A claimless intent somebody scanned and nobody confirmed: the claim can be released too.
  expect(
    actionsFor({
      ...PAID,
      status: "requires_confirmation",
      presentment: "terminal",
      claimed_at: "2026-10-27T02:00:00Z",
      user_ref: "pref_2",
    }),
  ).toEqual(["unclaim", "cancel"]);
  // Not in a mini app (claims there are the app's own), and not once unclaimed.
  expect(actionsFor({ ...PAID, status: "requires_confirmation", presentment: "qr", claimed_at: null, user_ref: null })).toEqual(["cancel"]);
  for (const status of ["processing", "canceled", "expired"] as const) expect(actionsFor({ ...PAID, status })).toEqual([]);
});

test("a refund's amount is the remainder unless one is typed, and a reason is required", () => {
  expect(refundAmountOf("", 25_000)).toBe(25_000);
  expect(refundAmountOf("10 000", 25_000)).toBe(10_000);
  expect(validateRefund("", "Бараа дутуу", 25_000)).toEqual({});
  expect(validateRefund("30000", "x", 25_000)).toEqual({ amount: "miniapp.payments.refund.error_too_much" });
  expect(validateRefund("0", "x", 25_000)).toEqual({ amount: "miniapp.payments.refund.error_amount" });
  expect(validateRefund("abc", "x", 25_000)).toEqual({ amount: "miniapp.payments.refund.error_amount" });
  expect(validateRefund("", "   ", 25_000)).toEqual({ reason: "miniapp.payments.refund.error_reason" });
  expect(validateRefund("", "я".repeat(256), 25_000)).toEqual({ reason: "miniapp.payments.refund.error_reason_long" });
});

test("only a live refund of a million or more asks for a fresh sign-in", () => {
  expect(needsStepUp(PAID, STEP_UP_AMOUNT)).toBe(true);
  expect(needsStepUp(PAID, STEP_UP_AMOUNT - 1)).toBe(false);
  expect(needsStepUp({ ...PAID, livemode: false }, 5_000_000)).toBe(false);
});

test("an actor is a kind; the person who paid is never anybody in particular", () => {
  expect(actorKind("app")).toBe("app");
  expect(actorKind("person")).toBe("person");
  expect(actorKind("job")).toBe("job");
  expect(actorKind("dashboard:m-1", "m-2")).toBe("member");
  expect(actorKind("dashboard:m-1", "m-1")).toBe("you");
  expect(actorKind(null)).toBe("unknown");
  expect(actorKind("something-new")).toBe("unknown");
});

test("the filter form becomes the handler's query, the end date inclusive", () => {
  expect(toPaymentFilter("live", EMPTY_FILTER)).toEqual({ environment: "live" });
  const f = toPaymentFilter("test", {
    ...EMPTY_FILTER,
    app_id: "a1",
    statuses: ["succeeded"],
    presentment: "qr",
    terminal_id: "t1",
    sub_merchant_id: "s1",
    from: "2026-10-01",
    to: "2026-10-31",
    amount_min: "1 000",
    amount_max: "50,000",
    q: "  order-1  ",
  });
  expect(f).toEqual({
    environment: "test",
    app_id: "a1",
    status: ["succeeded"],
    presentment: "qr",
    terminal_id: "t1",
    sub_merchant_id: "s1",
    created_gte: "2026-10-01T00:00:00+08:00",
    created_lt: "2026-11-01T00:00:00+08:00",
    amount_gte: 1_000,
    amount_lte: 50_000,
    q: "order-1",
  });
  // A terminal belongs to one app: without the app it is not sent.
  expect(toPaymentFilter("live", { ...EMPTY_FILTER, terminal_id: "t1" })).toEqual({ environment: "live" });
  expect(activeFilters({ ...EMPTY_FILTER, statuses: ["failed"], from: "2026-10-01", to: "2026-10-02" })).toBe(2);
});

test("a filter the module would refuse is caught before it is sent", () => {
  expect(filterError(EMPTY_FILTER)).toBeNull();
  expect(filterError({ ...EMPTY_FILTER, from: "2026-10-05", to: "2026-10-01" })).toBe("miniapp.payments.filter.error_range");
  expect(filterError({ ...EMPTY_FILTER, amount_min: "abc" })).toBe("miniapp.payments.filter.error_amount");
  expect(filterError({ ...EMPTY_FILTER, amount_min: "500", amount_max: "100" })).toBe("miniapp.payments.filter.error_amount_range");
});

test("?env= decides; absent, an organisation with nothing approved lands in test", () => {
  expect(environmentOf("?env=test", true)).toBe("test");
  expect(environmentOf("?env=live", false)).toBe("live");
  expect(environmentOf("", true)).toBe("live");
  expect(environmentOf("", false)).toBe("test");
  expect(environmentOf("?env=nope", null)).toBe("live");
  expect(withParam("?env=test", "pi", "pi_1")).toBe("?env=test&pi=pi_1");
  expect(withParam("?env=test&pi=pi_1", "pi", null)).toBe("?env=test");
  expect(sectionPath("payments")).toBe("/apps/miniapp/payments");
  expect(sectionPath("statements")).toBe("/apps/miniapp/payments/statements");
});
