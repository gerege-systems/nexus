/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The developer console's money screens: every payment of the organisation's
// apps, one payment's life, the support desk's four actions, refunds,
// statements and an app's payments broken down by where they were made.
//
// The routes are the mini app module's 1.10.0 (geregeapp.mn's
// modules/miniapp dashboard.go, statements.go, analytics_breakdown.go). A
// deployment on an older module answers each of them 404, and the screens
// say "not yet" rather than "broken" (MiniappState `feature`).
//
// A person is never named here. The module sends `user_ref` — a name for
// one payment, or a mini app's pairwise subject — and never a user id; these
// types have no field that could carry one. `dashboard:<id>` in a timeline is
// one of the organisation's own members, never the person who paid.

import { apiBase } from "@/shared/api/base";
import { request } from "../../../shared/api/client";
import type { Environment } from "./miniapp";
import { queryString, type IntentStatus, type Stats } from "./miniapp-console";

export type { IntentStatus };

export const PRESENTMENTS = ["app", "qr", "redirect", "terminal"] as const;
export type Presentment = (typeof PRESENTMENTS)[number];

/** {data, next_cursor} — the developer platform's list shape (dashboard.go `page`). */
export interface DataPage<T> {
  data: T[];
  next_cursor: string | null;
}

/** A payment as the dashboard lists it (dashPaymentView): the merchant's view, its app, and where it was paid. */
export interface DashPayment {
  id: string;
  object: string;
  status: IntentStatus;
  amount: number;
  currency: string;
  description: string;
  reference: string | null;
  /** null while a claimless intent is unclaimed; never a person's id. */
  user_ref: string | null;
  livemode: boolean;
  capture_method: "automatic" | "manual";
  refunded_amount: number;
  /** Set for a payment settled through the app's clearing account; null otherwise. */
  fee: number | null;
  net: number | null;
  failure_code: string | null;
  expires_at: string;
  capture_before: string | null;
  confirmed_at: string | null;
  created_at: string;
  metadata: Record<string, string> | null;
  presentment: Presentment;
  /** The terminal's id and the sub-merchant's id, with the registry's names beside them. */
  terminal: string | null;
  sub_merchant: string | null;
  return_url: string | null;
  claimed_at: string | null;
  min_age: number | null;
  capture_within: number | null;
  app_id: string;
  app_slug: string;
  terminal_label: string | null;
  sub_merchant_name: string | null;
}

export const REFUND_STATUSES = ["pending", "succeeded", "failed"] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

/** A refund as the dashboard lists it (dashRefundView). `actor`: "app" or "dashboard:<member>". */
export interface DashRefund {
  id: string;
  object: string;
  intent_id: string;
  amount: number;
  status: RefundStatus;
  reason: string;
  failure_code: string | null;
  livemode: boolean;
  created_at: string;
  updated_at: string;
  app_id: string;
  sub_merchant: string | null;
  /** "clearing" or "payout" — which account the money came back out of. */
  source: string | null;
  fee_returned: number;
  actor: string;
}

export const TIMELINE_KINDS = [
  "created",
  "claimed",
  "unclaimed",
  "held",
  "captured",
  "canceled",
  "expired",
  "failed",
  "refund_pending",
  "refund_succeeded",
  "refund_failed",
  "settled",
] as const;
export type TimelineKind = (typeof TIMELINE_KINDS)[number];

/** One moment of a payment's life. `actor` null: the records cannot tell who. */
export interface TimelineEntry {
  at: string;
  kind: TimelineKind;
  actor: string | null;
  refund?: string;
  settlement?: string;
  amount?: number;
}

/** A webhook event about the payment or one of its refunds, summed over its deliveries. */
export interface PaymentEvent {
  id: string;
  type: string;
  object_id: string;
  status: "pending" | "delivered" | "failed" | "skipped";
  attempts: number;
  last_status_code: number | null;
  delivered_at: string | null;
  created_at: string;
}

export interface DashPaymentDetail extends DashPayment {
  refunds: DashRefund[];
  timeline: TimelineEntry[];
  events: PaymentEvent[];
}

/** GET /dev/payments' filter, as the handler reads it (readPaymentFilter). */
export interface PaymentFilter {
  environment: Environment;
  app_id?: string;
  status?: readonly IntentStatus[];
  presentment?: Presentment;
  terminal_id?: string;
  sub_merchant_id?: string;
  /** RFC 3339 instants; `created_lt` excluded. */
  created_gte?: string;
  created_lt?: string;
  amount_gte?: number;
  amount_lte?: number;
  /** An exact `pi_…`, reference or user_ref. */
  q?: string;
  cursor?: string;
  limit?: number;
}

export interface RefundFilter {
  environment: Environment;
  app_id?: string;
  status?: RefundStatus;
  cursor?: string;
  limit?: number;
}

export const STATEMENT_TYPES = ["captured", "refunded", "fee", "settlement_paid", "fee_carried", "clearing_carried"] as const;
export type StatementType = (typeof STATEMENT_TYPES)[number];

/** One movement of an app's money (statementLine). Amounts are whole tögrög, signed. */
export interface StatementLine {
  date: string;
  at: string;
  type: StatementType;
  payment_intent: string | null;
  refund: string | null;
  settlement: string | null;
  sub_merchant: string | null;
  reference: string | null;
  gross: number;
  fee: number;
  net: number;
  balance_after: number;
  currency: string;
}

export interface Statement {
  object: "statement";
  app_id: string;
  sub_merchant: string | null;
  environment: Environment;
  from: string;
  to: string;
  timezone: string;
  currency: string;
  /** One per settlement stream: the app's own (sub_merchant null) and each sub-merchant's. */
  streams: { sub_merchant: string | null; opening_balance: number; closing_balance: number }[];
  totals: { captured: number; refunded: number; fees: number; settlement_paid: number; net: number };
  data: StatementLine[];
}

export interface StatementQuery {
  app_id: string;
  /** Ulaanbaatar dates, both included; the module's default is the last 30 days. */
  from?: string;
  to?: string;
  environment?: Environment;
  /** undefined: every stream; "": the app's own stream only. */
  sub_merchant_id?: string;
}

/** One row of an app's breakdown (breakdownRow). `key` "" is the payments that had none. */
export interface BreakdownRow {
  key: string;
  label: string;
  code?: string;
  payments: Partial<Record<IntentStatus, number>>;
  captured_amount: number;
  refunded_amount: number;
}

export interface Breakdown {
  presentment: BreakdownRow[];
  terminals: BreakdownRow[];
  sub_merchants: BreakdownRow[];
}

/** GET /dev/apps/{id}/analytics with 1.10.0's `breakdown` (absent on an older module). */
export interface AppBreakdown {
  app_id: string;
  from: string;
  to: string;
  environment: Environment;
  totals: Stats;
  breakdown?: Breakdown;
}

/** The registry's terminals and sub-merchants, as much of them as a filter needs. */
export interface TerminalOption {
  id: string;
  code: string;
  label: string;
  status: string;
}

export interface SubMerchantOption {
  id: string;
  code: string;
  display_name: string;
  status: string;
}

/** A file the browser saves, as the server named it. */
export interface Download {
  blob: Blob;
  filename: string;
}

// ---------------------------------------------------------------- the calls

const enc = encodeURIComponent;
const payment = (pi: string) => `/miniapp/dev/payments/${enc(pi)}`;

/**
 * A new Idempotency-Key for one action. The screen makes one when the person
 * decides (opens the confirmation, changes the amount or the reason) and
 * sends the same one again on every retry of that decision — a double click,
 * a dropped connection, the repeat after a fresh sign-in — so the module
 * answers one capture, one refund, however many times it is asked.
 */
export function newIdempotencyKey(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  c?.getRandomValues?.(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function paymentQuery(f: PaymentFilter, extra: Record<string, string> = {}): string {
  return queryString({
    environment: f.environment,
    app_id: f.app_id,
    status: f.status && f.status.length > 0 ? f.status.join(",") : undefined,
    presentment: f.presentment,
    terminal_id: f.terminal_id,
    sub_merchant_id: f.sub_merchant_id,
    created_gte: f.created_gte,
    created_lt: f.created_lt,
    amount_gte: f.amount_gte,
    amount_lte: f.amount_lte,
    q: f.q,
    cursor: f.cursor,
    limit: f.limit,
    ...extra,
  });
}

function statementQuery(q: StatementQuery, format?: "csv"): string {
  // `sub_merchant_id=` (empty) means the app's own stream, so it is set by
  // hand rather than through queryString, which drops empty values.
  const search = new URLSearchParams();
  search.set("app_id", q.app_id);
  if (q.from) search.set("from", q.from);
  if (q.to) search.set("to", q.to);
  if (q.environment) search.set("environment", q.environment);
  if (q.sub_merchant_id !== undefined) search.set("sub_merchant_id", q.sub_merchant_id);
  if (format) search.set("format", format);
  return `?${search.toString()}`;
}

const action = (key: string, body?: unknown): RequestInit => ({
  method: "POST",
  headers: { "Idempotency-Key": key },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

/** The filename in Content-Disposition, or `fallback`. */
export function filenameOf(disposition: string | null, fallback: string): string {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition || "");
  if (!match) return fallback;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/**
 * A CSV the module streams. Not `request()`: that reads JSON. A refusal is
 * thrown in the same shape request() throws (status, code, body), so the
 * screen describes it the same way.
 */
async function download(path: string, fallback: string): Promise<Download> {
  let locale = "mn";
  try {
    if (typeof window !== "undefined") locale = window.localStorage.getItem("locale") || "mn";
  } catch {
    /* storage blocked: default locale */
  }
  const res = await fetch(`${apiBase()}${path}`, { headers: { Accept: "text/csv", "Accept-Language": locale }, credentials: "include" });
  if (!res.ok) {
    let body: Record<string, unknown> = {};
    try {
      body = (await res.json()) as Record<string, unknown>;
    } catch {
      // an edge proxy's HTML page
    }
    const failure = new Error(typeof body.error === "string" ? body.error : "Request failed") as Error & {
      status?: number;
      code?: string;
      body?: Record<string, unknown>;
    };
    failure.status = res.status;
    if (typeof body.code === "string") failure.code = body.code;
    failure.body = body;
    throw failure;
  }
  return { blob: await res.blob(), filename: filenameOf(res.headers.get("Content-Disposition"), fallback) };
}

export const miniappPaymentsApi = {
  // -------------------------------------------------------------- payments
  payments: (f: PaymentFilter) => request<DataPage<DashPayment>>(`/miniapp/dev/payments${paymentQuery(f)}`),
  /** The same filter as a CSV (≤ 100 000 rows, no cursor). Needs miniapp.finance. */
  paymentsCsv: (f: PaymentFilter) =>
    download(
      `/miniapp/dev/payments${paymentQuery({ ...f, cursor: undefined, limit: undefined }, { format: "csv" })}`,
      `payments-${f.environment}.csv`,
    ),
  payment: (pi: string) => request<DashPaymentDetail>(payment(pi)),

  // --------------------------------------------- actions (miniapp.payments)
  /** 200 the intent captured; 202 the ledger has not answered yet. */
  capture: (pi: string, key: string) => request<DashPayment>(`${payment(pi)}/capture`, action(key)),
  /** An unpaid intent ends; a held one is released. */
  cancel: (pi: string, key: string) => request<DashPayment>(`${payment(pi)}/cancel`, action(key)),
  /** Lets go of a claim nobody confirmed (claimless intents). */
  unclaim: (pi: string, key: string) => request<DashPayment>(`${payment(pi)}/unclaim`, action(key)),
  /**
   * 201 a new refund, 200 its replay, 202 one the ledger has not answered.
   * A live refund of 1 000 000₮ or more is refused 403 `fresh_sign_in_required`
   * for an old session; request() opens the sign-in sheet and sends the same
   * request — same key — once more.
   */
  refund: (pi: string, input: { amount?: number; reason: string }, key: string) =>
    request<DashRefund>(`${payment(pi)}/refunds`, action(key, input)),

  // ---------------------------------------------------------------- refunds
  refunds: (f: RefundFilter) =>
    request<DataPage<DashRefund>>(
      `/miniapp/dev/refunds${queryString({ environment: f.environment, app_id: f.app_id, status: f.status, cursor: f.cursor, limit: f.limit })}`,
    ),

  // ---------------------------------------------- statements (miniapp.finance)
  statement: (q: StatementQuery) => request<Statement>(`/miniapp/dev/statements${statementQuery(q)}`),
  statementCsv: (q: StatementQuery) =>
    download(`/miniapp/dev/statements${statementQuery(q, "csv")}`, `statement-${q.from ?? ""}-${q.to ?? ""}.csv`),

  // -------------------------------------------------------------- breakdown
  breakdown: (appId: string, q: { from?: string; to?: string; environment?: Environment }) =>
    request<AppBreakdown>(
      `/miniapp/dev/apps/${enc(appId)}/analytics${queryString({ from: q.from, to: q.to, environment: q.environment })}`,
    ),

  // ---------------------------------------------------- filter options only
  terminals: (appId: string) => request<{ data: TerminalOption[] }>(`/miniapp/dev/apps/${enc(appId)}/terminals`),
  subMerchants: (appId: string) => request<{ data: SubMerchantOption[] }>(`/miniapp/dev/apps/${enc(appId)}/sub-merchants`),
};
