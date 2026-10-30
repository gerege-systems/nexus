/**
 * The developer console's money screens (src/features/miniapp/payments): the
 * list and a payment's detail, the four actions behind miniapp.payments, the
 * CSV and statements behind miniapp.finance, and the rule that matters most —
 * one decision is one Idempotency-Key, sent again on every retry of it and
 * replaced only when the decision changes.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { DashPayment, DashPaymentDetail } from "@/features/miniapp/api/miniapp-payments";
import { APP, refusal } from "./helpers/miniapp";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  payments: vi.fn(),
  paymentsCsv: vi.fn(),
  payment: vi.fn(),
  capture: vi.fn(),
  cancel: vi.fn(),
  unclaim: vi.fn(),
  refund: vi.fn(),
  refunds: vi.fn(),
  statement: vi.fn(),
  statementCsv: vi.fn(),
  breakdown: vi.fn(),
  terminals: vi.fn(),
  subMerchants: vi.fn(),
  listApps: vi.fn(),
  getMe: vi.fn(),
}));
vi.mock("@/features/miniapp/api/miniapp-payments", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp-payments")>()),
  miniappPaymentsApi: stub,
}));
vi.mock("@/features/miniapp/api/miniapp", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp")>()),
  miniappApi: { listApps: stub.listApps },
}));
vi.mock("@/shell/api", () => ({ api: { getMe: stub.getMe }, apiBase: () => "http://localhost:8080/api/v1" }));

import { PaymentsConsole } from "@/features/miniapp/payments/payments-console";
import { resetAccess } from "@/shell/access";

const PAID: DashPayment = {
  id: "pi_aaaaaaaaaaaaaaaaaaaaaaaa",
  object: "payment_intent",
  status: "succeeded",
  amount: 25_000,
  currency: "MNT",
  description: "Кофе",
  reference: "order-1",
  user_ref: "pref_7Hk2",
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
  metadata: { order: "1" },
  presentment: "app",
  terminal: null,
  sub_merchant: null,
  return_url: null,
  claimed_at: null,
  min_age: null,
  capture_within: null,
  app_id: APP.id,
  app_slug: APP.slug,
  terminal_label: null,
  sub_merchant_name: null,
};

const HELD: DashPayment = {
  ...PAID,
  id: "pi_bbbbbbbbbbbbbbbbbbbbbbbb",
  status: "requires_capture",
  capture_method: "manual",
  confirmed_at: null,
};

function detailOf(p: DashPayment): DashPaymentDetail {
  return {
    ...p,
    refunds: [],
    timeline: [
      { at: p.created_at, kind: "created", actor: "app" },
      { at: "2026-10-27T02:00:00Z", kind: "captured", actor: "dashboard:dev-1" },
    ],
    events: [
      {
        id: "evt_1",
        type: "payment_intent.succeeded",
        object_id: p.id,
        status: "delivered",
        attempts: 1,
        last_status_code: 200,
        delivered_at: "2026-10-27T02:00:01Z",
        created_at: "2026-10-27T02:00:00Z",
      },
    ],
  };
}

function signedIn(permissions: string[]) {
  stub.getMe.mockResolvedValue({ id: "dev-1", is_admin: false, permissions: ["miniapp.read", ...permissions] });
}

beforeEach(() => {
  resetAccess();
  window.history.replaceState(null, "", "/apps/miniapp/payments");
  stub.listApps.mockResolvedValue({ apps: [{ ...APP, review_status: "approved" }] });
  stub.payments.mockResolvedValue({ data: [PAID, HELD], next_cursor: null });
  stub.payment.mockImplementation(async (id: string) => detailOf(id === HELD.id ? HELD : PAID));
  stub.terminals.mockResolvedValue({ data: [] });
  stub.subMerchants.mockResolvedValue({ data: [] });
});

async function openPayment(p: DashPayment) {
  fireEvent.click(await screen.findByRole("button", { name: `miniapp.payments.list.open_for {id=${p.id}}` }));
  return screen.findByRole("dialog", { name: "miniapp.payments.detail.title" });
}

test("the list is live by default, filtered by what is picked, and a row opens its timeline", async () => {
  signedIn(["miniapp.payments"]);
  render(<PaymentsConsole section="payments" />);
  await screen.findByText(PAID.id);
  expect(stub.payments).toHaveBeenCalledWith(expect.objectContaining({ environment: "live", limit: 25 }));

  const sheet = await openPayment(PAID);
  expect(await within(sheet).findByText("miniapp.payments.timeline.captured")).toBeDefined();
  // A member's action names the reader as "you"; the payer is only ever a user_ref.
  expect(within(sheet).getByText("miniapp.payments.actor.you")).toBeDefined();
  expect(within(sheet).getByText(PAID.user_ref!)).toBeDefined();
  expect(within(sheet).getByText("payment_intent.succeeded")).toBeDefined();
  expect(window.location.search).toBe(`?pi=${PAID.id}`);
});

test("without miniapp.payments nothing is offered; without miniapp.finance there is no CSV", async () => {
  signedIn([]);
  render(<PaymentsConsole section="payments" />);
  await screen.findByText(PAID.id);
  expect(screen.queryByRole("button", { name: "miniapp.payments.export_csv" })).toBeNull();
  expect(screen.getByText("miniapp.payments.export_needs_finance")).toBeDefined();

  const sheet = await openPayment(HELD);
  await within(sheet).findByText("miniapp.payments.detail.timeline");
  expect(within(sheet).queryByRole("button", { name: "miniapp.payments.action.capture" })).toBeNull();
  expect(within(sheet).getByText("miniapp.payments.detail.no_actions {permission=miniapp.payments}")).toBeDefined();
});

test("a capture is confirmed first and carries the key the sheet made", async () => {
  signedIn(["miniapp.payments"]);
  stub.capture.mockResolvedValue({ ...HELD, status: "succeeded" });
  render(<PaymentsConsole section="payments" />);
  const sheet = await openPayment(HELD);
  fireEvent.click(await within(sheet).findByRole("button", { name: "miniapp.payments.action.capture" }));

  const confirm = await screen.findByRole("dialog", { name: "miniapp.payments.action.capture_title" });
  expect(stub.capture).not.toHaveBeenCalled();
  fireEvent.click(within(confirm).getByRole("button", { name: "miniapp.payments.action.capture" }));
  await waitFor(() => expect(stub.capture).toHaveBeenCalledTimes(1));
  const [pi, key] = stub.capture.mock.calls[0];
  expect(pi).toBe(HELD.id);
  expect(typeof key).toBe("string");
  expect(key.length).toBeGreaterThan(0);
});

test("a refund retried is the same key; a changed reason is a new decision and a new key", async () => {
  signedIn(["miniapp.payments"]);
  const dropped = () => Object.assign(new Error("network"), { status: 502 });
  stub.refund.mockRejectedValueOnce(dropped()).mockRejectedValueOnce(dropped());
  render(<PaymentsConsole section="payments" />);
  const sheet = await openPayment(PAID);
  fireEvent.click(await within(sheet).findByRole("button", { name: "miniapp.payments.action.refund" }));

  const form = await screen.findByRole("dialog", { name: "miniapp.payments.refund.title" });
  const submit = within(form).getByRole("button", { name: /miniapp\.payments\.refund\.submit/ });
  // No reason, no request.
  fireEvent.click(submit);
  expect(await within(form).findByText("miniapp.payments.refund.error_reason {limit=255}")).toBeDefined();
  expect(stub.refund).not.toHaveBeenCalled();

  fireEvent.change(within(form).getByRole("textbox", { name: /miniapp\.payments\.refund\.reason/ }), { target: { value: "Бараа дутуу" } });
  fireEvent.click(submit);
  await waitFor(() => expect(stub.refund).toHaveBeenCalledTimes(1));
  await within(form).findByRole("alert");
  // The same decision again: same key.
  fireEvent.click(submit);
  await waitFor(() => expect(stub.refund).toHaveBeenCalledTimes(2));
  const [first, second] = stub.refund.mock.calls;
  expect(first[0]).toBe(PAID.id);
  expect(first[1]).toEqual({ reason: "Бараа дутуу" });
  expect(second[2]).toBe(first[2]);

  // A different reason is a different body: a new key, or the module would refuse it as a conflict.
  stub.refund.mockRejectedValueOnce(refusal(409, { code: "not_refundable" }));
  fireEvent.change(within(form).getByRole("textbox", { name: /miniapp\.payments\.refund\.reason/ }), { target: { value: "Гомдол" } });
  fireEvent.click(submit);
  await waitFor(() => expect(stub.refund).toHaveBeenCalledTimes(3));
  expect(stub.refund.mock.calls[2][2]).not.toBe(first[2]);
  expect(await within(form).findByText("miniapp.payments.refusal.not_refundable")).toBeDefined();

  // And once it goes through, the sheet closes and the payment is read again.
  stub.refund.mockResolvedValueOnce({ id: "re_1", status: "succeeded", amount: 25_000 });
  fireEvent.click(submit);
  await waitFor(() => expect(stub.refund).toHaveBeenCalledTimes(4));
  await waitFor(() => expect(stub.payment).toHaveBeenCalledTimes(2));
});

test("a live refund of a million says a fresh sign-in may be asked", async () => {
  signedIn(["miniapp.payments"]);
  const big = { ...PAID, amount: 1_500_000 };
  stub.payments.mockResolvedValue({ data: [big], next_cursor: null });
  stub.payment.mockResolvedValue(detailOf(big));
  render(<PaymentsConsole section="payments" />);
  const sheet = await openPayment(big);
  fireEvent.click(await within(sheet).findByRole("button", { name: "miniapp.payments.action.refund" }));
  const form = await screen.findByRole("dialog", { name: "miniapp.payments.refund.title" });
  expect(within(form).getByText("miniapp.payments.refund.step_up_title")).toBeDefined();
  fireEvent.change(within(form).getByLabelText(/miniapp\.payments\.refund\.amount/), { target: { value: "1000" } });
  expect(within(form).queryByText("miniapp.payments.refund.step_up_title")).toBeNull();
});

test("statements are miniapp.finance's: without it nothing is asked", async () => {
  signedIn(["miniapp.payments"]);
  render(<PaymentsConsole section="statements" />);
  expect(await screen.findByText("miniapp.payments.no_permission_title")).toBeDefined();
  expect(stub.statement).not.toHaveBeenCalled();
});

test("with miniapp.finance a statement is read for the first app and its totals are shown", async () => {
  signedIn(["miniapp.finance"]);
  stub.statement.mockResolvedValue({
    object: "statement",
    app_id: APP.id,
    sub_merchant: null,
    environment: "live",
    from: "2026-09-28",
    to: "2026-10-27",
    timezone: "Asia/Ulaanbaatar",
    currency: "MNT",
    streams: [{ sub_merchant: null, opening_balance: 0, closing_balance: 0 }],
    totals: { captured: 25_000, refunded: 0, fees: 0, settlement_paid: 25_000, net: 0 },
    data: [
      {
        date: "2026-10-27",
        at: "2026-10-27T02:00:00Z",
        type: "captured",
        payment_intent: PAID.id,
        refund: null,
        settlement: null,
        sub_merchant: null,
        reference: "order-1",
        gross: 25_000,
        fee: 0,
        net: 25_000,
        balance_after: 25_000,
        currency: "MNT",
      },
      {
        date: "2026-10-27",
        at: "2026-10-27T02:00:00Z",
        type: "settlement_paid",
        payment_intent: PAID.id,
        refund: null,
        settlement: null,
        sub_merchant: null,
        reference: "order-1",
        gross: 0,
        fee: 0,
        net: -25_000,
        balance_after: 0,
        currency: "MNT",
      },
    ],
  });
  render(<PaymentsConsole section="statements" />);
  expect(await screen.findByText("miniapp.payments.statement_type.settlement_paid")).toBeDefined();
  expect(stub.statement).toHaveBeenCalledWith(expect.objectContaining({ app_id: APP.id, environment: "live", sub_merchant_id: undefined }));
});

test("an organisation with nothing approved opens in test mode, with its band", async () => {
  signedIn([]);
  stub.listApps.mockResolvedValue({ apps: [APP] });
  stub.payments.mockResolvedValue({ data: [], next_cursor: null });
  render(<PaymentsConsole section="payments" />);
  expect(await screen.findByText("miniapp.payments.test_band_title")).toBeDefined();
  await waitFor(() => expect(stub.payments).toHaveBeenCalledWith(expect.objectContaining({ environment: "test" })));
  expect(await screen.findByText("miniapp.payments.list.empty_test")).toBeDefined();
});

test("an older module's 404 is not-yet-available, a missing permission says which", async () => {
  signedIn([]);
  stub.payments.mockRejectedValue(refusal(404, { error: "not found" }));
  const { unmount } = render(<PaymentsConsole section="payments" />);
  expect(await screen.findByText("miniapp.state.unsupported_title")).toBeDefined();
  unmount();

  stub.refunds.mockRejectedValue(refusal(403, { code: "permission_required", permission: "miniapp.read" }));
  render(<PaymentsConsole section="refunds" />);
  expect(await screen.findByText("miniapp.payments.no_permission_body {permission=miniapp.read}")).toBeDefined();
});
