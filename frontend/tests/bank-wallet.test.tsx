/**
 * The person's wallet (src/features/bank/Wallet.tsx): the overview it draws, and
 * the two answers that are not faults — 503, the wallet is not on here; 403,
 * it is not turned on for this person.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  walletSummary: vi.fn(),
  walletAccounts: vi.fn(),
  walletTransactions: vi.fn(),
  walletProducts: vi.fn(),
  installPersonApp: vi.fn(),
  getMe: vi.fn(),
}));
vi.mock("@/features/bank/api", () => ({
  bankApi: {
    walletSummary: stub.walletSummary,
    walletAccounts: stub.walletAccounts,
    walletTransactions: stub.walletTransactions,
    walletProducts: stub.walletProducts,
  },
}));
vi.mock("@/shared/api", () => ({
  api: { installPersonApp: stub.installPersonApp, getMe: stub.getMe },
  apiBase: () => "http://localhost:8080/api/v1",
}));

import { Wallet } from "@/features/bank/wallet";
import { resetAccess } from "@/shell/access";

beforeEach(() => resetAccess());

const SUMMARY = {
  currency: "MNT",
  balance: 1284305,
  available: 1200000,
  held: 84305,
  accounts_count: 1,
  month: { income: 1254000, expenses: 500000, net: 754000 },
  previous_month: { income: 1000000, expenses: 528000, net: 472000 },
  month_start: "2026-09-30T16:00:00Z",
  truncated: false,
};
const ACCOUNT = {
  id: "acc-1",
  external_customer_id: "u-1",
  holder_name: "Б. Батболд",
  name: "Үндсэн данс",
  account_number: "100101234567",
  iban: "MN120001000100101234",
  currency: "MNT",
  balance: 1284305,
  balances: { ledger: 1284305, held: 84305, available: 1200000 },
  status: "active",
  created_at: "2026-01-01T00:00:00Z",
};
const failure = (status: number) => Object.assign(new Error("x"), { status });

function ready() {
  stub.getMe.mockResolvedValue({ id: "u-1", is_admin: false, name: "Батболд" });
  stub.walletSummary.mockResolvedValue(SUMMARY);
  stub.walletAccounts.mockResolvedValue({ accounts: [ACCOUNT] });
  stub.walletTransactions.mockResolvedValue({
    data: [
      {
        id: "t-1",
        entry_id: "e-1",
        reference: "R-1",
        kind: "transfer",
        direction: "credit",
        amount: 50000,
        fee: 0,
        balance_after: 1284305,
        description: "Цалин",
        counterparty: { iban: "MN98", name: "Гэрэгэ ХХК" },
        created_at: new Date().toISOString(),
      },
    ],
    next_before: null,
  });
}

test("the overview: balance, the month against the last, and the latest movement", async () => {
  ready();
  render(<Wallet />);

  expect(await screen.findByText("1 284 305₮")).toBeDefined();
  expect(screen.getByText("bank.wallet.title")).toBeDefined();
  // The income card, and the month's report card behind it.
  expect(screen.getAllByText("1 254 000₮").length).toBeGreaterThan(0);
  // Income rose from 1,000,000 to 1,254,000.
  expect(screen.getByText("+25.4%")).toBeDefined();
  expect(await screen.findByText("Гэрэгэ ХХК")).toBeDefined();
  expect(stub.walletTransactions).toHaveBeenCalledWith("acc-1", { limit: 50 });
});

test("hiding amounts hides every figure and is remembered", async () => {
  ready();
  render(<Wallet />);
  await screen.findByText("1 284 305₮");

  fireEvent.click(screen.getByRole("button", { name: "bank.balance.hide" }));
  expect(screen.queryByText("1 284 305₮")).toBeNull();
  expect(screen.queryByText("1 254 000₮")).toBeNull();
  expect(localStorage.getItem("gerege_wallet_hidden")).toBe("true");
});

test("503 is a calm empty state, not an error", async () => {
  stub.getMe.mockResolvedValue({ id: "u-1", is_admin: false });
  stub.walletSummary.mockRejectedValue(failure(503));
  stub.walletAccounts.mockRejectedValue(failure(503));
  render(<Wallet />);
  expect(await screen.findByText("bank.state.off_title")).toBeDefined();
  expect(screen.queryByRole("button", { name: "bank.action.turn_on" })).toBeNull();
});

test("403 offers to turn the wallet on for this person, and then loads it", async () => {
  ready();
  stub.walletSummary.mockRejectedValueOnce(failure(403));
  stub.walletAccounts.mockRejectedValueOnce(failure(403));
  stub.installPersonApp.mockResolvedValue(undefined);
  render(<Wallet />);

  fireEvent.click(await screen.findByRole("button", { name: "bank.action.turn_on" }));
  await waitFor(() => expect(stub.installPersonApp).toHaveBeenCalledWith("bank"));
  expect(await screen.findByText("1 284 305₮")).toBeDefined();
});

test("no account yet: the way to open one", async () => {
  ready();
  stub.walletAccounts.mockResolvedValue({ accounts: [] });
  render(<Wallet />);
  expect(await screen.findByText("bank.state.no_accounts_title")).toBeDefined();
  expect(screen.getByRole("button", { name: "bank.action.open_account" })).toBeDefined();
});
