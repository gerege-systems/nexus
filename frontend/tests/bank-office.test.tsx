/**
 * The bank's back office: freezing an account needs a reason the route can
 * record, and an organisation that is not the bank's operator is told so
 * rather than shown an error.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  officeCustomers: vi.fn(),
  officeCustomerAccounts: vi.fn(),
  freezeAccount: vi.fn(),
  unfreezeAccount: vi.fn(),
  officeSummary: vi.fn(),
  amlFlags: vi.fn(),
  reviewAMLFlag: vi.fn(),
  getMe: vi.fn(),
}));
vi.mock("@/features/bank/api", () => ({ bankApi: stub }));
vi.mock("@/shell/api", () => ({ api: { getMe: stub.getMe }, apiBase: () => "http://localhost:8080/api/v1" }));

import { OfficeCustomers } from "@/features/bank/office/office-customers";
import { OfficeOverview } from "@/features/bank/office/office-overview";
import { OfficeAML } from "@/features/bank/office/office-aml";
import { resetAccess } from "@/shell/access";

// The identity is cached per page load (src/shell/access.ts); each test is a new person.
beforeEach(() => resetAccess());

const CUSTOMER = {
  id: "c-1",
  external_id: "u-1",
  name: "Б. Батболд",
  kyc_tier: "verified",
  status: "active",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};
const ACCOUNT = {
  id: "acc-1",
  external_customer_id: "u-1",
  holder_name: "Б. Батболд",
  name: "Үндсэн данс",
  account_number: "100101234567",
  iban: "MN120001000100101234",
  currency: "MNT",
  balance: 1000,
  balances: { ledger: 1000, held: 0, available: 1000 },
  status: "active",
  created_at: "2026-01-01T00:00:00Z",
};

test("freezing an account asks for a reason and sends it", async () => {
  stub.getMe.mockResolvedValue({ id: "op-1", is_admin: false, permissions: ["bank.read", "bank.manage"] });
  stub.officeCustomers.mockResolvedValue({ data: [CUSTOMER], next_cursor: null });
  stub.officeCustomerAccounts.mockResolvedValue({ accounts: [ACCOUNT] });
  stub.freezeAccount.mockResolvedValue({ ...ACCOUNT, status: "frozen", status_reason: "Сэжигтэй орлого" });
  render(<OfficeCustomers />);

  fireEvent.click(await screen.findByRole("button", { name: "Б. Батболд" }));
  fireEvent.click(await screen.findByRole("button", { name: "bank.office.freeze" }));

  const confirm = (await screen.findAllByRole("button", { name: "bank.office.freeze" })).at(-1) as HTMLButtonElement;
  // No reason, no freeze: it is what the next operator unfreezes on.
  expect(confirm.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/bank\.office\.reason$/), { target: { value: "  Сэжигтэй орлого " } });
  expect(confirm.disabled).toBe(false);
  fireEvent.click(confirm);

  await waitFor(() => expect(stub.freezeAccount).toHaveBeenCalledWith("acc-1", "Сэжигтэй орлого"));
  expect(await screen.findByText("bank.office.unfreeze")).toBeDefined();
});

test("without bank.manage there is nothing to press", async () => {
  stub.getMe.mockResolvedValue({ id: "op-2", is_admin: false, permissions: ["bank.read"] });
  stub.officeCustomers.mockResolvedValue({ data: [CUSTOMER], next_cursor: null });
  stub.officeCustomerAccounts.mockResolvedValue({ accounts: [ACCOUNT] });
  render(<OfficeCustomers />);

  fireEvent.click(await screen.findByRole("button", { name: "Б. Батболд" }));
  expect(await screen.findByText("bank.office.manage_hint")).toBeDefined();
  expect(screen.queryByRole("button", { name: "bank.office.freeze" })).toBeNull();
});

test("another organisation is told the back office is the operator's", async () => {
  stub.getMe.mockResolvedValue({ id: "op-3", is_admin: true });
  stub.officeSummary.mockRejectedValue(Object.assign(new Error("forbidden"), { status: 403 }));
  render(<OfficeOverview />);
  expect(await screen.findByText("bank.office.operator_only_title")).toBeDefined();
});

test("an AML flag closes with an optional note and leaves the open list", async () => {
  stub.getMe.mockResolvedValue({ id: "op-1", is_admin: true });
  const flag = {
    id: "f-1",
    entry_id: "e-1",
    account_id: "acc-1",
    account_number: "100101234567",
    holder_name: "Б. Батболд",
    amount: 25000000,
    direction: "credit",
    code: "LARGE_CREDIT",
    status: "open",
    note: "",
    reviewed_by: null,
    reviewed_at: null,
    created_at: "2026-10-20T03:00:00Z",
  };
  stub.amlFlags.mockResolvedValue({ data: [flag], next_cursor: null });
  stub.reviewAMLFlag.mockResolvedValue({ ...flag, status: "reviewed", note: "" });
  render(<OfficeAML />);

  fireEvent.click(await screen.findByRole("button", { name: "bank.office.review" }));
  fireEvent.click(await screen.findByRole("button", { name: "bank.office.mark_reviewed" }));
  await waitFor(() => expect(stub.reviewAMLFlag).toHaveBeenCalledWith("f-1", ""));
  expect(stub.amlFlags).toHaveBeenCalledWith({ status: "open", cursor: undefined });
  await waitFor(() => expect(screen.queryByText("LARGE_CREDIT")).toBeNull());
});
