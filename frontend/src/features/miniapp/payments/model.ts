/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { DictionaryKey } from "@/shared/i18n";
import type { Environment } from "@/features/miniapp/api/miniapp";
import type {
  DashPayment,
  IntentStatus,
  PaymentFilter,
  Presentment,
  RefundStatus,
  StatementType,
  TimelineKind,
} from "@/features/miniapp/api/miniapp-payments";
import { addDays } from "../analytics";
import { parseAmount } from "../sandbox";

/*
 * The money screens' rules as plain functions — what each action may be
 * offered on, what a filter form sends, who an actor is — so a test holds
 * them to the module's (payments.go cancel, merchant_http.go unclaim,
 * dashboard.go handleDevRefund) without rendering anything. The server runs
 * every rule again and its answer wins; these decide only what is offered.
 */

export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";

/** The console's four sections, each its own route so a menu can name it. */
export const SECTIONS = ["payments", "refunds", "statements", "breakdown"] as const;
export type Section = (typeof SECTIONS)[number];

export const PAYMENTS_PATH = "/apps/miniapp/payments";

export function sectionPath(section: Section): string {
  return section === "payments" ? PAYMENTS_PATH : `${PAYMENTS_PATH}/${section}`;
}

/** The permissions (§3.5): the four actions, and money read in bulk. */
export const PERM_PAYMENTS = "miniapp.payments";
export const PERM_FINANCE = "miniapp.finance";

/**
 * A live refund this large asks for a fresh sign-in (dashboardStepUp, §3.6).
 * The screen only warns; the server decides and request() handles its 403.
 */
export const STEP_UP_AMOUNT = 1_000_000;

/** The refund reason's limit (refundReasonMax). Required in the console. */
export const REASON_MAX = 255;

export const STATUS_TONE: Record<IntentStatus, Tone> = {
  requires_confirmation: "info",
  processing: "info",
  requires_capture: "warning",
  succeeded: "success",
  partially_refunded: "warning",
  refunded: "neutral",
  canceled: "neutral",
  expired: "neutral",
  failed: "danger",
};

export const REFUND_TONE: Record<RefundStatus, Tone> = {
  pending: "info",
  succeeded: "success",
  failed: "danger",
};

export const TIMELINE_TONE: Record<TimelineKind, Tone> = {
  created: "neutral",
  claimed: "info",
  unclaimed: "neutral",
  held: "warning",
  captured: "success",
  canceled: "neutral",
  expired: "neutral",
  failed: "danger",
  refund_pending: "info",
  refund_succeeded: "success",
  refund_failed: "danger",
  settled: "accent",
};

export const STATEMENT_TONE: Record<StatementType, Tone> = {
  captured: "success",
  refunded: "warning",
  fee: "neutral",
  settlement_paid: "accent",
  fee_carried: "neutral",
  clearing_carried: "neutral",
};

// ---------------------------------------------------------------- actions

/** What is left to refund. */
export const refundable = (p: Pick<DashPayment, "amount" | "refunded_amount">) => Math.max(0, p.amount - p.refunded_amount);

/** A manual capture's hold is in place: take it. */
export const canCapture = (p: Pick<DashPayment, "status">) => p.status === "requires_capture";

/**
 * cancel (payments.go): an unpaid intent (payable — requires_confirmation,
 * failed) ends; a held one (requires_capture) is released.
 */
export const canCancel = (p: Pick<DashPayment, "status">) =>
  p.status === "requires_confirmation" || p.status === "failed" || p.status === "requires_capture";

/** unclaim (merchant_http.go): a claimless intent somebody claimed and nobody confirmed. */
export const canUnclaim = (p: Pick<DashPayment, "status" | "presentment" | "claimed_at" | "user_ref">) =>
  p.status === "requires_confirmation" && p.presentment !== "app" && !!p.claimed_at && !!p.user_ref;

/** A captured payment with something left to give back. */
export const canRefund = (p: Pick<DashPayment, "status" | "amount" | "refunded_amount">) =>
  (p.status === "succeeded" || p.status === "partially_refunded") && refundable(p) > 0;

export type Action = "capture" | "cancel" | "unclaim" | "refund";

export function actionsFor(p: DashPayment): Action[] {
  const out: Action[] = [];
  if (canCapture(p)) out.push("capture");
  if (canRefund(p)) out.push("refund");
  if (canUnclaim(p)) out.push("unclaim");
  if (canCancel(p)) out.push("cancel");
  return out;
}

/** Whether a refund of `amount` on `p` will ask for a fresh sign-in first. */
export const needsStepUp = (p: Pick<DashPayment, "livemode">, amount: number) => p.livemode && amount >= STEP_UP_AMOUNT;

/** The refund form's own checks, as dictionary keys. The server checks again. */
export function validateRefund(raw: string, reason: string, remaining: number): { amount?: DictionaryKey; reason?: DictionaryKey } {
  const errors: { amount?: DictionaryKey; reason?: DictionaryKey } = {};
  const amount = refundAmountOf(raw, remaining);
  if (!Number.isInteger(amount) || amount < 1) errors.amount = "miniapp.payments.refund.error_amount";
  else if (amount > remaining) errors.amount = "miniapp.payments.refund.error_too_much";
  const text = reason.trim();
  if (!text) errors.reason = "miniapp.payments.refund.error_reason";
  else if ([...text].length > REASON_MAX) errors.reason = "miniapp.payments.refund.error_reason_long";
  return errors;
}

/** An empty amount is the whole remainder; anything else is what was typed. */
export function refundAmountOf(raw: string, remaining: number): number {
  return raw.trim() === "" ? remaining : parseAmount(raw);
}

// ----------------------------------------------------------------- actors

export type ActorKind = "app" | "person" | "job" | "member" | "you" | "unknown";

/**
 * Who a timeline entry or a refund names (§5.3): the app's backend, the
 * person who paid (never who), a job, or one of the organisation's members
 * at the console — "you" when it was the reader.
 */
export function actorKind(actor: string | null | undefined, me?: string | null): ActorKind {
  if (!actor) return "unknown";
  if (actor === "app" || actor === "person" || actor === "job") return actor;
  if (actor.startsWith("dashboard:")) return me && actor === `dashboard:${me}` ? "you" : "member";
  return "unknown";
}

// ----------------------------------------------------------------- filters

/** The list's filter form, as text a person edits. */
export interface FilterValues {
  app_id: string;
  statuses: IntentStatus[];
  presentment: Presentment | "";
  terminal_id: string;
  sub_merchant_id: string;
  /** Ulaanbaatar dates, YYYY-MM-DD, both included. */
  from: string;
  to: string;
  amount_min: string;
  amount_max: string;
  q: string;
}

export const EMPTY_FILTER: FilterValues = {
  app_id: "",
  statuses: [],
  presentment: "",
  terminal_id: "",
  sub_merchant_id: "",
  from: "",
  to: "",
  amount_min: "",
  amount_max: "",
  q: "",
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Midnight of an Ulaanbaatar date as the RFC 3339 instant the handler reads. Mongolia is UTC+8 the year round. */
export const ubMidnight = (date: string) => `${date}T00:00:00+08:00`;

/** Whether the filter can be sent: dates in order, amounts that are amounts. */
export function filterError(v: FilterValues): DictionaryKey | null {
  if ((v.from && !DATE_RE.test(v.from)) || (v.to && !DATE_RE.test(v.to))) return "miniapp.payments.filter.error_date";
  if (v.from && v.to && v.from > v.to) return "miniapp.payments.filter.error_range";
  for (const raw of [v.amount_min, v.amount_max])
    if (raw.trim() && Number.isNaN(parseAmount(raw))) return "miniapp.payments.filter.error_amount";
  if (v.amount_min.trim() && v.amount_max.trim() && parseAmount(v.amount_min) > parseAmount(v.amount_max))
    return "miniapp.payments.filter.error_amount_range";
  return null;
}

/** The form as GET /dev/payments' query. `to` is inclusive here, exclusive on the wire. */
export function toPaymentFilter(environment: Environment, v: FilterValues): PaymentFilter {
  const f: PaymentFilter = { environment };
  if (v.app_id) f.app_id = v.app_id;
  if (v.statuses.length) f.status = v.statuses;
  if (v.presentment) f.presentment = v.presentment;
  // A terminal or sub-merchant belongs to one app; without it they are not offered.
  if (v.app_id && v.terminal_id) f.terminal_id = v.terminal_id;
  if (v.app_id && v.sub_merchant_id) f.sub_merchant_id = v.sub_merchant_id;
  if (DATE_RE.test(v.from)) f.created_gte = ubMidnight(v.from);
  if (DATE_RE.test(v.to)) f.created_lt = ubMidnight(addDays(v.to, 1));
  if (v.amount_min.trim() && !Number.isNaN(parseAmount(v.amount_min))) f.amount_gte = parseAmount(v.amount_min);
  if (v.amount_max.trim() && !Number.isNaN(parseAmount(v.amount_max))) f.amount_lte = parseAmount(v.amount_max);
  const q = v.q.trim();
  if (q) f.q = q.slice(0, 128);
  return f;
}

/** How many filters are set, for the "filters (3)" button. */
export function activeFilters(v: FilterValues): number {
  let n = 0;
  if (v.app_id) n++;
  if (v.statuses.length) n++;
  if (v.presentment) n++;
  if (v.app_id && v.terminal_id) n++;
  if (v.app_id && v.sub_merchant_id) n++;
  if (v.from || v.to) n++;
  if (v.amount_min.trim() || v.amount_max.trim()) n++;
  return n;
}

// --------------------------------------------------------------- the URL

/**
 * `?env=test|live` (§4.0): what the console shows. Absent, live — unless no
 * app of the organisation is approved yet, when there is nothing live to see
 * and the sandbox is where the developer is.
 */
export function environmentOf(search: string, anyApproved: boolean | null): Environment {
  const env = new URLSearchParams(search).get("env");
  if (env === "test" || env === "live") return env;
  return anyApproved === false ? "test" : "live";
}

/** `search` with one parameter set (or removed with null), as `?…` or "". */
export function withParam(search: string, name: string, value: string | null): string {
  const params = new URLSearchParams(search);
  if (value === null || value === "") params.delete(name);
  else params.set(name, value);
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** A payment id as the module makes one (newIntentID, validIntentID): `pi_` and 24 base62 characters. */
export const PAYMENT_ID_RE = /^pi_[0-9A-Za-z]{24}$/;
