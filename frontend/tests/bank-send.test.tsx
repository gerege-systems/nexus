/**
 * Sending money from the wallet (src/features/bank/send-sheet.tsx).
 *
 * The rule under test is the Idempotency-Key: made once per attempt, sent
 * unchanged by every retry of that attempt — a dropped connection after the
 * ledger posted must come back as a replay, never as a second transfer — and
 * made anew when anything the transfer is made of changes.
 */
import { expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({ resolveRecipient: vi.fn(), transfer: vi.fn() }));
vi.mock("@/features/bank/api", () => ({ bankApi: stub }));

import { SendSheet } from "@/features/bank/send-sheet";
import type { WalletAccount } from "@/features/bank/api";

const ACCOUNT: WalletAccount = {
  id: "acc-1",
  external_customer_id: "u-1",
  holder_name: "Б. Батболд",
  name: "Үндсэн данс",
  account_number: "100101234567",
  iban: "MN120001000100101234567".slice(0, 20),
  currency: "MNT",
  balance: 500000,
  balances: { ledger: 500000, held: 0, available: 500000 },
  status: "active",
  created_at: "2026-01-01T00:00:00Z",
};

const RECIPIENT = { iban: "MN980005000500987654", account_number: "500987654321", holder_name: "Д*** С***" };
const RECEIPT = {
  entry_id: "e-1",
  reference: "R-1",
  amount: 25000,
  fee: 100,
  from: { iban: ACCOUNT.iban, name: ACCOUNT.holder_name },
  to: { iban: RECIPIENT.iban, name: RECIPIENT.holder_name },
  description: "",
  balance_after: 474900,
  created_at: "2026-10-22T05:00:00Z",
};

async function fillAndConfirm(amount: string) {
  fireEvent.change(screen.getByLabelText("bank.send.recipient"), { target: { value: "MN98 0005 0005 0098 7654" } });
  fireEvent.click(screen.getByRole("button", { name: "bank.send.check" }));
  expect(await screen.findByText(RECIPIENT.holder_name)).toBeDefined();
  fireEvent.change(screen.getByLabelText("bank.send.amount"), { target: { value: amount } });
  fireEvent.click(screen.getByRole("button", { name: "bank.action.continue" }));
  return screen.findByRole("button", { name: "bank.action.send_now" });
}

test("the recipient is looked up before anything can be sent", async () => {
  stub.resolveRecipient.mockResolvedValue(RECIPIENT);
  render(<SendSheet open onOpenChange={() => {}} accounts={[ACCOUNT]} onSent={() => {}} />);

  const proceed = screen.getByRole("button", { name: "bank.action.continue" });
  fireEvent.change(screen.getByLabelText("bank.send.amount"), { target: { value: "1000" } });
  expect((proceed as HTMLButtonElement).disabled).toBe(true);

  fireEvent.change(screen.getByLabelText("bank.send.recipient"), { target: { value: "mn98 0005 0005 0098 7654" } });
  fireEvent.click(screen.getByRole("button", { name: "bank.send.check" }));
  await screen.findByText(RECIPIENT.holder_name);
  // Spaces gone, upper case: what the ledger looks up is the number, not the typing.
  expect(stub.resolveRecipient).toHaveBeenCalledWith("MN980005000500987654");
  expect((screen.getByRole("button", { name: "bank.action.continue" }) as HTMLButtonElement).disabled).toBe(false);
});

test("a retry after a dropped connection sends the same Idempotency-Key", async () => {
  stub.resolveRecipient.mockResolvedValue(RECIPIENT);
  stub.transfer.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(RECEIPT);
  const onSent = vi.fn();
  render(<SendSheet open onOpenChange={() => {}} accounts={[ACCOUNT]} onSent={onSent} />);

  fireEvent.click(await fillAndConfirm("25000"));
  fireEvent.click(await screen.findByRole("button", { name: "bank.action.retry" }));

  expect(await screen.findByText("bank.send.done_title")).toBeDefined();
  expect(stub.transfer).toHaveBeenCalledTimes(2);
  const [first, second] = stub.transfer.mock.calls;
  expect(first[0]).toEqual({ from_account_id: "acc-1", to: RECIPIENT.iban, amount: 25000, description: undefined });
  expect(first[1]).toMatch(/.{8,128}/);
  expect(second[1]).toBe(first[1]);
  expect(onSent).toHaveBeenCalledTimes(1);
});

test("changing the amount after a failure is a new attempt with a new key", async () => {
  stub.resolveRecipient.mockResolvedValue(RECIPIENT);
  stub.transfer.mockRejectedValueOnce(Object.assign(new Error("үлдэгдэл хүрэлцэхгүй"), { status: 422 })).mockResolvedValueOnce(RECEIPT);
  render(<SendSheet open onOpenChange={() => {}} accounts={[ACCOUNT]} onSent={() => {}} />);

  fireEvent.click(await fillAndConfirm("25000"));
  // The ledger's own refusal is shown as it came.
  expect(await screen.findByText("үлдэгдэл хүрэлцэхгүй")).toBeDefined();

  fireEvent.click(screen.getByRole("button", { name: "bank.action.back" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "bank.action.retry" })).toBeNull());
  fireEvent.change(screen.getByLabelText("bank.send.amount"), { target: { value: "20000" } });
  fireEvent.click(screen.getByRole("button", { name: "bank.action.continue" }));
  fireEvent.click(await screen.findByRole("button", { name: /bank\.action\.(send_now|retry)/ }));

  await screen.findByText("bank.send.done_title");
  const [first, second] = stub.transfer.mock.calls;
  expect(second[0].amount).toBe(20000);
  expect(second[1]).not.toBe(first[1]);
});

test("more than the available balance cannot be sent", async () => {
  stub.resolveRecipient.mockResolvedValue(RECIPIENT);
  render(<SendSheet open onOpenChange={() => {}} accounts={[ACCOUNT]} onSent={() => {}} />);
  fireEvent.change(screen.getByLabelText("bank.send.recipient"), { target: { value: RECIPIENT.iban } });
  fireEvent.click(screen.getByRole("button", { name: "bank.send.check" }));
  await screen.findByText(RECIPIENT.holder_name);
  fireEvent.change(screen.getByLabelText("bank.send.amount"), { target: { value: "500001" } });
  expect(screen.getByText("bank.send.too_much")).toBeDefined();
  expect((screen.getByRole("button", { name: "bank.action.continue" }) as HTMLButtonElement).disabled).toBe(true);
});
