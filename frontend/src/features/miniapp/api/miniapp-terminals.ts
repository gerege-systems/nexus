/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A merchant's registry and its money out (the mini app module's 1.7.0 and
// 1.11.0 in geregeapp.mn — modules/miniapp merchant*.go, terminal_tools*.go,
// printsheet.go, payout_links.go, settlement_http_app.go;
// docs/developer-platform.md §4.1, §5.5):
//
//   - terminals: a vending machine, a till, a sticker — one per place a person
//     pays. Listed, registered one at a time or up to 500 from a spreadsheet,
//     changed, switched off, counted, and printed as a sheet of stickers (a
//     PDF the module draws);
//   - sub-merchants: the owners a platform takes payments for, and the
//     requests that ask each owner's account holder to approve it as the
//     owner's payout;
//   - settlements: what the app was paid out, under the operator's terms.
//
// The terminals and sub-merchants are ONE registry for both environments —
// a terminal's sub-merchant is where its live captures go — which is why a
// test API key may only read it. The console writes it either way (the
// module's devRegistry runs every console write as live); what it checks is
// the member: `miniapp.manage` for a write, `miniapp.develop` for a batch,
// `miniapp.read` for the rest. The GET sticker sheet is the reader's; the
// POST one, which takes any number of terminals, is the manager's.
//
// A deployment on an older module answers 404, and the tabs say "not yet".

import { request } from "../../../shared/api/client";
import type { Environment } from "./miniapp";
import { queryString } from "./miniapp-console";
import { filenameOf, type Download } from "./miniapp-payments";
import { apiBase } from "@/shared/api/base";

export type RegistryStatus = "active" | "disabled";

// ---------------------------------------------------------------- terminals

/** A terminal as the module shows it (terminalView). */
export interface Terminal {
  id: string;
  object: "terminal";
  /** The server's, never changes: what a person types when the QR will not scan. */
  code: string;
  /** `<PUBLIC_ORIGIN>/pay/t/<code>` — the sticker's QR and the NFC tag. Names the terminal, never an amount. */
  url: string;
  label: string;
  location: string;
  reference: string | null;
  /** The sub-merchant's id, or null for the app's own. */
  sub_merchant: string | null;
  status: RegistryStatus;
  created_at: string;
  updated_at: string;
}

/** POST needs `label`; PATCH changes only what it sends. `sub_merchant_id: ""` clears the owner. */
export interface TerminalInput {
  label?: string;
  location?: string;
  reference?: string;
  sub_merchant_id?: string;
  status?: RegistryStatus;
}

export type BatchRowStatus = "created" | "existing" | "failed" | "skipped";

/** One row's outcome, in the order sent (batchResult). */
export interface BatchRowResult {
  index: number;
  status: BatchRowStatus;
  terminal: Terminal | null;
  error?: { code: "reference_taken" | "invalid_sub_merchant" | "internal_error" | string; error: string };
}

export interface BatchResult {
  object: "terminal_batch";
  data: BatchRowResult[];
  created: number;
  existing: number;
  failed: number;
  skipped: number;
}

export const PRINT_LAYOUTS = ["a4-24", "label-50", "label-40", "tent-a6"] as const;
export type PrintLayout = (typeof PRINT_LAYOUTS)[number];
export type PrintLocale = "mn" | "en";

export interface PrintOptions {
  /** Printed in this order; none = every active terminal. */
  terminal_ids?: string[];
  layout: PrintLayout;
  locale: PrintLocale;
  /** false = exact-size pages for a label printer. */
  crop_marks: boolean;
}

/** One day's (or the range's) counters of a terminal (terminalDay). */
export interface TerminalDay {
  date?: string;
  /** Baskets the machine opened. */
  intents: number;
  /** Those a person took to the payment sheet (a scan or a tap). */
  claimed: number;
  payments: Record<string, number>;
  captured_amount: number;
  refunded_amount: number;
}

export interface TerminalStats {
  object: "terminal_stats";
  terminal: Terminal;
  from: string;
  to: string;
  timezone: string;
  environment: Environment;
  currency: string;
  totals: TerminalDay;
  days: TerminalDay[];
  last_payment: { id: string; amount: number; currency: string; status: string; confirmed_at: string } | null;
  open_intent: { id: string; amount: number; currency: string; status: string; expires_at: string } | null;
}

// ------------------------------------------------------------ sub-merchants

/** A sub-merchant as its platform sees it: the payout masked, never the account's id. */
export interface SubMerchant {
  id: string;
  object: "sub_merchant";
  /** The platform's own id for the owner; never changes. */
  code: string;
  display_name: string;
  legal_name: string;
  reg_no: string;
  status: RegistryStatus;
  /** Whether a holder approved a payout account. */
  payouts_configured: boolean;
  /** `******3456`, or null. */
  payout_account: string | null;
  payout_linked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubMerchantInput {
  code?: string;
  display_name?: string;
  legal_name?: string;
  reg_no?: string;
  status?: RegistryStatus;
}

export const PAYOUT_LINK_STATUSES = ["pending", "approved", "declined", "canceled", "superseded", "expired"] as const;
export type PayoutLinkStatus = (typeof PAYOUT_LINK_STATUSES)[number];

/** A request to an account's holder (payoutLinkView). `terms` is what the holder agrees to. */
export interface PayoutLink {
  id: string;
  object: "payout_link";
  sub_merchant: string;
  status: PayoutLinkStatus;
  account_masked: string;
  requested_at: string;
  expires_at: string;
  decided_at: string | null;
  terms: { mn: string; en: string };
}

// -------------------------------------------------------------- settlements

/** A settlement as the developer sees it (settlementView). Amounts are whole tögrög. */
export interface Settlement {
  id: string;
  object: "settlement";
  /** `void` is the developer's only: a run the operator cancelled, its payments in a later one. */
  status: "pending" | "paid" | "failed" | "void";
  cutoff: string;
  gross: number;
  refunds: number;
  reserve_refunds: number;
  fee: number;
  /** gross − refunds − fee. */
  net: number;
  holdback: number;
  released: number;
  recovered: number;
  paid: number;
  intent_count: number;
  destination_masked: string | null;
  holdback_release_at: string | null;
  livemode: boolean;
  created_at: string;
  paid_at: string | null;
  refund_count: number;
  fee_assessed: number;
  fee_returned: number;
  fee_carried_in: number;
  fee_carried_out: number;
  clearing_carried_in: number;
  clearing_carried_out: number;
  failure_code: string | null;
  /** The sub-merchant whose stream this is; null for the app's own. */
  sub_merchant: string | null;
}

export const SETTLEMENT_STATUSES = ["pending", "paid", "failed", "void"] as const;
export type SettlementStatus = (typeof SETTLEMENT_STATUSES)[number];

export interface SettlementDetail extends Settlement {
  intents: { id: string; amount: number; fee: number; reference: string | null; confirmed_at: string | null }[];
  refund_items: { id: string; intent_id: string; amount: number; fee_returned: number; source: string }[];
  /** More lines than the answer carries; the statement has all of them. */
  truncated: boolean;
}

export interface SettlementPage {
  items: Settlement[];
  next_cursor: string | null;
  has_more: boolean;
}

/** The operator's terms, without the operator's notes (ruleView). */
export interface PaymentRule {
  id: string;
  version: number;
  effective_from: string;
  in_effect: boolean;
  current: boolean;
  /** Basis points of the amount: 150 = 1.5 %. */
  fee_bps: number;
  fee_fixed: number;
  fee_min: number | null;
  fee_max: number | null;
  /** Whether a refund keeps the fee (true) or returns it. */
  refund_fee: boolean;
  /** daily | weekdays | manual | weekly:<day>. */
  schedule: string;
  settle_time: string;
  timezone: string;
  delay_days: number;
  created_at: string;
  updated_at: string;
}

export interface PaymentRuleAnswer {
  current: PaymentRule | null;
  upcoming: PaymentRule[];
  /** What applies when the operator has set nothing. */
  default: PaymentRule;
  settlements_enabled: boolean;
  settlement_since: string | null;
}

// ------------------------------------------------------- the module's rules

export const MAX_BATCH = 500;
export const LABEL_MAX = 60;
export const LOCATION_MAX = 120;
export const DISPLAY_NAME_MAX = 80;
export const LEGAL_NAME_MAX = 160;
export const REG_NO_MAX = 20;
/** terminalInput.apply: the developer's own id for a machine. */
export const REFERENCE_RE = /^[A-Za-z0-9_.:-]{1,64}$/;
/** subMerchantInput.apply: the platform's own id for an owner. */
export const SUB_CODE_RE = /^[A-Za-z0-9_.:-]{1,40}$/;
/**
 * How many terminals the reader's GET sheet names in its address. 100 ids is
 * about 3.7 KB of query — under every proxy's line limit; more goes in the
 * POST body, which is the manager's.
 */
export const SHEET_GET_MAX = 100;

const chars = (s: string) => [...s].length;

export interface TerminalValues {
  label: string;
  location: string;
  reference: string;
  sub_merchant_id: string;
}

export type TerminalErrors = Partial<Record<keyof TerminalValues, "required" | "too_long" | "invalid">>;

/** What the module would refuse in a terminal, checked before it is asked. */
export function validateTerminal(v: TerminalValues): TerminalErrors {
  const out: TerminalErrors = {};
  const label = v.label.trim();
  if (!label) out.label = "required";
  else if (chars(label) > LABEL_MAX) out.label = "too_long";
  if (chars(v.location.trim()) > LOCATION_MAX) out.location = "too_long";
  const ref = v.reference.trim();
  if (ref && !REFERENCE_RE.test(ref)) out.reference = "invalid";
  return out;
}

/** The form as a create body, or as a PATCH of what changed (an emptied reference or owner is sent as "", which clears it). */
export function terminalBody(v: TerminalValues, before?: Terminal | null): TerminalInput {
  const label = v.label.trim();
  const location = v.location.trim();
  const reference = v.reference.trim();
  const sub = v.sub_merchant_id;
  if (!before) {
    const body: TerminalInput = { label };
    if (location) body.location = location;
    if (reference) body.reference = reference;
    if (sub) body.sub_merchant_id = sub;
    return body;
  }
  const patch: TerminalInput = {};
  if (label !== before.label) patch.label = label;
  if (location !== before.location) patch.location = location;
  if (reference !== (before.reference ?? "")) patch.reference = reference;
  if (sub !== (before.sub_merchant ?? "")) patch.sub_merchant_id = sub;
  return patch;
}

export interface SubMerchantValues {
  code: string;
  display_name: string;
  legal_name: string;
  reg_no: string;
}

export type SubMerchantErrors = Partial<Record<keyof SubMerchantValues, "required" | "too_long" | "invalid">>;

export function validateSubMerchant(v: SubMerchantValues, creating: boolean): SubMerchantErrors {
  const out: SubMerchantErrors = {};
  if (creating) {
    const code = v.code.trim();
    if (!code) out.code = "required";
    else if (!SUB_CODE_RE.test(code)) out.code = "invalid";
  }
  const name = v.display_name.trim();
  if (!name) out.display_name = "required";
  else if (chars(name) > DISPLAY_NAME_MAX) out.display_name = "too_long";
  if (chars(v.legal_name.trim()) > LEGAL_NAME_MAX) out.legal_name = "too_long";
  if (chars(v.reg_no.trim()) > REG_NO_MAX) out.reg_no = "too_long";
  return out;
}

/** A create body, or the PATCH of what changed — `code` never changes (400 `code_immutable`). */
export function subMerchantBody(v: SubMerchantValues, before?: SubMerchant | null): SubMerchantInput {
  const display_name = v.display_name.trim();
  const legal_name = v.legal_name.trim();
  const reg_no = v.reg_no.trim();
  if (!before) {
    const body: SubMerchantInput = { code: v.code.trim(), display_name };
    if (legal_name) body.legal_name = legal_name;
    if (reg_no) body.reg_no = reg_no;
    return body;
  }
  const patch: SubMerchantInput = {};
  if (display_name !== before.display_name) patch.display_name = display_name;
  if (legal_name !== before.legal_name) patch.legal_name = legal_name;
  if (reg_no !== before.reg_no) patch.reg_no = reg_no;
  return patch;
}

/** An account as the module reads it (normaliseAccount): spaces and dashes out, upper case. */
export function normaliseAccount(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

/** An MN IBAN (MN + 18 digits) or the bank's 10-digit account number (accountNumRE). */
export function isAccountNumber(raw: string): boolean {
  return /^(MN\d{18}|\d{10})$/.test(normaliseAccount(raw));
}

/** The spreadsheet a developer starts from: the module's columns, one example row. */
export const BATCH_TEMPLATE = 'label,location,reference,sub_merchant_code\nМашин №1,"СБД, 1-р хороо",vm-1,\n';

/** Data rows in a CSV the module would read: the header and blank lines do not count. */
export function csvDataRows(text: string): number {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  let n = 0;
  let quoted = false;
  let first = true;
  for (const line of lines) {
    // A quoted cell can hold a newline; a line that ends inside quotes continues the row.
    const starting = !quoted;
    for (const ch of line) if (ch === '"') quoted = !quoted;
    if (!starting) continue;
    if (first) {
      if (line.trim()) first = false;
      continue;
    }
    if (line.replace(/[,;]/g, "").trim()) n++;
  }
  return n;
}

/** `terminals[3].label` → row 3, field label (a validation_error's details[].path). */
export function batchIssueRow(path: string): { index: number; field: string } | null {
  const m = /^terminals\[(\d+)\](?:\.(\w+))?$/.exec(path);
  return m ? { index: Number(m[1]), field: m[2] ?? "" } : null;
}

/** Whether the reader's GET can carry this sheet; otherwise it is the manager's POST. */
export function sheetFitsGet(ids: readonly string[] | undefined): boolean {
  return !ids || ids.length <= SHEET_GET_MAX;
}

/** A settlement's numbers as a spreadsheet the accountant keeps beside the statement. */
export function settlementsCsv(list: readonly Settlement[], subName: (id: string | null) => string = (id) => id ?? ""): string {
  const cols = [
    "id",
    "status",
    "created_at",
    "cutoff",
    "paid_at",
    "sub_merchant",
    "intent_count",
    "gross",
    "refunds",
    "fee",
    "net",
    "paid",
    "destination",
  ];
  const cell = (v: string | number | null) => {
    const s = v === null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = list.map((s) =>
    [
      s.id,
      s.status,
      s.created_at,
      s.cutoff,
      s.paid_at,
      subName(s.sub_merchant),
      s.intent_count,
      s.gross,
      s.refunds,
      s.fee,
      s.net,
      s.paid,
      s.destination_masked,
    ]
      .map(cell)
      .join(","),
  );
  // A BOM, so Excel reads the Cyrillic as UTF-8.
  return `﻿${[cols.join(","), ...rows].join("\r\n")}\r\n`;
}

/** A fee in basis points as a percentage: 150 → "1.5". */
export function bpsPercent(bps: number): string {
  return String(Math.round(bps) / 100);
}

// -------------------------------------------------------------------- calls

const enc = encodeURIComponent;
const app = (id: string) => `/miniapp/dev/apps/${enc(id)}`;
const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

/**
 * A PDF the module draws. Not `request()`: that reads JSON. A refusal is
 * thrown in the shape request() throws (status, code, body) so the screen
 * describes it the same way.
 */
async function pdf(path: string, init: RequestInit = {}, fallback = "terminals.pdf"): Promise<Download> {
  let locale = "mn";
  try {
    if (typeof window !== "undefined") locale = window.localStorage.getItem("locale") || "mn";
  } catch {
    /* storage blocked: default locale */
  }
  const headers: Record<string, string> = { Accept: "application/pdf", "Accept-Language": locale };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${apiBase()}${path}`, { ...init, headers, credentials: "include" });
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

export const miniappTerminalsApi = {
  // -------------------------------------------------------------- terminals
  terminals: (appId: string) => request<{ data: Terminal[] }>(`${app(appId)}/terminals`),
  terminal: (appId: string, tid: string) => request<Terminal>(`${app(appId)}/terminals/${enc(tid)}`),
  /** 201 registered; 200 the terminal already under that reference. */
  createTerminal: (appId: string, input: TerminalInput) => request<Terminal>(`${app(appId)}/terminals`, json("POST", input)),
  updateTerminal: (appId: string, tid: string, patch: TerminalInput) =>
    request<Terminal>(`${app(appId)}/terminals/${enc(tid)}`, json("PATCH", patch)),
  /**
   * A spreadsheet as it is — the module reads the CSV itself (header in any
   * order, `;` from Excel, a BOM) so that what the console accepts is exactly
   * what the API accepts. Every row is checked first; one bad row refuses all.
   */
  batchCsv: (appId: string, csv: string) =>
    request<BatchResult>(`${app(appId)}/terminals/batch`, { method: "POST", headers: { "Content-Type": "text/csv" }, body: csv }),
  stats: (appId: string, tid: string, q: { from?: string; to?: string; environment?: Environment }) =>
    request<TerminalStats>(
      `${app(appId)}/terminals/${enc(tid)}/stats${queryString({ from: q.from, to: q.to, environment: q.environment })}`,
    ),
  /**
   * The sticker sheet. Up to SHEET_GET_MAX terminals (or every active one) go
   * as a GET — the reader's; more as a POST — the manager's.
   */
  printSheet: (appId: string, opt: PrintOptions, slug = "app") => {
    const fallback = `terminals-${slug}-${opt.layout}.pdf`;
    const base = `${app(appId)}/terminals/print-sheet`;
    if (sheetFitsGet(opt.terminal_ids)) {
      const q = queryString({
        terminal_ids: opt.terminal_ids && opt.terminal_ids.length ? opt.terminal_ids.join(",") : undefined,
        layout: opt.layout,
        locale: opt.locale,
        crop_marks: opt.crop_marks ? undefined : "false",
      });
      return pdf(`${base}${q}`, {}, fallback);
    }
    return pdf(base, json("POST", opt), fallback);
  },

  // ---------------------------------------------------------- sub-merchants
  subMerchants: (appId: string) => request<{ data: SubMerchant[] }>(`${app(appId)}/sub-merchants`),
  subMerchant: (appId: string, sid: string) => request<SubMerchant>(`${app(appId)}/sub-merchants/${enc(sid)}`),
  /** 201 registered; 200 the one already under that code. */
  createSubMerchant: (appId: string, input: SubMerchantInput) => request<SubMerchant>(`${app(appId)}/sub-merchants`, json("POST", input)),
  updateSubMerchant: (appId: string, sid: string, patch: SubMerchantInput) =>
    request<SubMerchant>(`${app(appId)}/sub-merchants/${enc(sid)}`, json("PATCH", patch)),
  /** Asks the account's holder in Gerege App; a pending earlier request is canceled. */
  requestPayoutLink: (appId: string, sid: string, account: string) =>
    request<PayoutLink>(`${app(appId)}/sub-merchants/${enc(sid)}/payout-link`, json("POST", { account: normaliseAccount(account) })),
  /** The latest 50, newest first. */
  payoutLinks: (appId: string, sid: string) => request<{ data: PayoutLink[] }>(`${app(appId)}/sub-merchants/${enc(sid)}/payout-links`),

  // ------------------------------------------------------------ settlements
  paymentRule: (appId: string) => request<PaymentRuleAnswer>(`${app(appId)}/payment-rule`),
  settlements: (appId: string, q: { status?: SettlementStatus; cursor?: string; limit?: number } = {}) =>
    request<SettlementPage>(`${app(appId)}/settlements${queryString({ status: q.status, cursor: q.cursor, limit: q.limit })}`),
  settlement: (appId: string, sid: string) => request<SettlementDetail>(`${app(appId)}/settlements/${enc(sid)}`),
};
