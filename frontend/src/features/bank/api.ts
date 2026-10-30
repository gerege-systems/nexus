/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The wallet app (catalogue slug `bank`): a person's own accounts under
// /bank/me, and the bank's back office under /bank/office.
//
// The module lives in a distribution (geregeapp.mn's `mn.gerege.bank`) and the
// ledger behind it in core-banking's core-server; these are the shapes its
// routes answer with, which are core-server's own passed through. The screens
// import this file directly rather than through src/shared/api/index.ts, so a deployment
// that never opens the wallet never loads it.
//
// Amounts are whole tögrög (int64 on the wire): the ledger keeps no fractions
// and the transfer route refuses 1000.50 rather than rounding it.

import { request } from "../../shared/api/client";

export type Direction = "debit" | "credit";
export type AccountStatus = "active" | "frozen" | "closed" | "dormant";
export type KYCTier = "none" | "basic" | "verified" | "company";
export type CustomerStatus = "active" | "blocked" | "closed";
export type AMLFlagStatus = "open" | "reviewed";

/** Income, what left (amount plus fee), and the difference, over one month. */
export interface WalletPeriod {
  income: number;
  expenses: number;
  net: number;
}

/** GET /bank/me/summary — the dashboard's first answer. */
export interface WalletSummary {
  currency: string;
  /** Posted balance across the person's MNT accounts. */
  balance: number;
  available: number;
  held: number;
  accounts_count: number;
  /** This month, in Ulaanbaatar time. */
  month: WalletPeriod;
  previous_month: WalletPeriod;
  month_start: string;
  /** The server stopped paging an account early; the month's figures are partial. */
  truncated: boolean;
}

export interface WalletBalances {
  ledger: number;
  held: number;
  available: number;
}

export interface WalletAccount {
  id: string;
  customer_id?: string;
  external_customer_id: string;
  holder_name: string;
  name: string;
  /** 12 digits, BBB SS NNNNNN C. */
  account_number: string;
  iban: string;
  branch_code?: string;
  sector_code?: string;
  currency: string;
  balance: number;
  balances: WalletBalances;
  status: AccountStatus;
  status_reason?: string;
  ownership?: string;
  category?: string;
  product_code?: string;
  created_at: string;
}

export interface WalletProduct {
  code: string;
  version: number;
  category: string;
  name: string;
  terms_version?: string;
  active: boolean;
}

/** One side of a movement. Absent for, say, a funding posting. */
export interface Party {
  iban: string;
  name: string;
}

export interface WalletTransaction {
  id: string;
  entry_id: string;
  reference: string;
  kind: string;
  direction: Direction;
  /** What reached or left the counterparty; the fee is separate. */
  amount: number;
  /** Charged on top of `amount` on a debit, 0 otherwise. */
  fee: number;
  balance_after: number;
  description: string;
  counterparty: Party | null;
  created_at: string;
}

/** Newest first. `next_before` goes back as `before` for the next page; null at the end. */
export interface TransactionPage {
  data: WalletTransaction[];
  next_before: string | null;
}

/** A recipient before money goes to them; the ledger masks the name ("Б*** Д***"). */
export interface ResolvedAccount {
  iban: string;
  account_number: string;
  holder_name: string;
}

export interface Transfer {
  entry_id: string;
  reference: string;
  amount: number;
  fee: number;
  fee_covered?: number;
  from: Party;
  to: Party;
  from_account_id?: string;
  to_account_id?: string | null;
  description: string;
  /** The sender's balance after the posting. */
  balance_after: number;
  created_at: string;
}

export interface TransferInput {
  from_account_id: string;
  /** IBAN or 12-digit account number. */
  to: string;
  amount: number;
  description?: string;
}

export interface OpenAccountInput {
  holder_name: string;
  name?: string;
  product_code?: string;
}

// ---------------------------------------------------------------- back office

export interface EODRun {
  business_date: string;
  status: "running" | "completed" | "alert" | string;
  started_at: string;
  finished_at: string | null;
}

export interface BankingSummary {
  accounts_total: number;
  accounts_by_ownership: Record<string, number>;
  frozen_accounts: number;
  active_holds: number;
  active_holds_amount: number;
  open_aml_flags: number;
  customer_deposits: number;
  settlement: number;
  wire_clearing: number;
  customer_receivable: number;
  suspense: number;
  last_eod: EODRun | null;
}

export interface BankCustomer {
  id: string;
  /** The platform user id — what /office/customers/{id}/accounts takes. */
  external_id: string;
  name: string;
  kyc_tier: KYCTier;
  status: CustomerStatus;
  created_at: string;
  updated_at: string;
}

export interface CursorPage<T> {
  data: T[];
  next_cursor: string | null;
}

export interface AMLFlag {
  id: string;
  entry_id: string;
  account_id: string;
  account_number: string;
  holder_name: string;
  amount: number;
  direction: Direction;
  code: string;
  status: AMLFlagStatus;
  note: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

const query = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

export const bankApi = {
  walletSummary: () => request<WalletSummary>("/bank/me/summary"),
  walletProducts: () => request<{ products: WalletProduct[] }>("/bank/me/products"),
  walletAccounts: () => request<{ accounts: WalletAccount[] }>("/bank/me/accounts"),
  openWalletAccount: (input: OpenAccountInput) =>
    request<WalletAccount>("/bank/me/accounts", { method: "POST", body: JSON.stringify(input) }),
  walletTransactions: (accountId: string, page: { limit?: number; before?: string } = {}) =>
    request<TransactionPage>(`/bank/me/accounts/${encodeURIComponent(accountId)}/transactions${query(page)}`),
  resolveRecipient: (to: string) => request<ResolvedAccount>(`/bank/me/resolve${query({ to })}`),
  /**
   * The key is the caller's, chosen once per attempt and sent again unchanged
   * on every retry of that attempt: it is the only thing between a dropped
   * connection after "send" and paying twice. The server answers 200 instead
   * of 201 when it recognised the key and moved nothing.
   */
  transfer: (input: TransferInput, idempotencyKey: string) =>
    request<Transfer>("/bank/me/transfers", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    }),

  officeSummary: () => request<BankingSummary>("/bank/office/summary"),
  officeCustomers: (filter: { kyc_tier?: string; status?: string; cursor?: string } = {}) =>
    request<CursorPage<BankCustomer>>(`/bank/office/customers${query(filter)}`),
  officeCustomerAccounts: (externalId: string) =>
    request<{ accounts: WalletAccount[] | null }>(`/bank/office/customers/${encodeURIComponent(externalId)}/accounts`),
  /** A reason (1–200 characters) is required: it is what the next operator unfreezes on. */
  freezeAccount: (accountId: string, reason: string) =>
    request<WalletAccount>(`/bank/office/accounts/${encodeURIComponent(accountId)}/freeze`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  unfreezeAccount: (accountId: string, reason: string) =>
    request<WalletAccount>(`/bank/office/accounts/${encodeURIComponent(accountId)}/unfreeze`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  amlFlags: (filter: { status?: string; cursor?: string } = {}) =>
    request<CursorPage<AMLFlag>>(`/bank/office/aml${query(filter)}`),
  reviewAMLFlag: (flagId: string, note: string) =>
    request<AMLFlag>(`/bank/office/aml/${encodeURIComponent(flagId)}/review`, {
      method: "POST",
      body: JSON.stringify({ note }),
    }),
};
