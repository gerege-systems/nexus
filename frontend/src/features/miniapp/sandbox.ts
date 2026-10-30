/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { CaptureMethod, DeliveryStatus, IntentStatus, PaymentIntent, SimulateAction } from "@/features/miniapp/api/miniapp-console";

/*
 * The sandbox's rules (devtools.go, payments.go testOutcome), kept out of the
 * components so a test can hold them to the module's.
 */

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export const DELIVERY_TONE: Record<DeliveryStatus, Tone> = {
  pending: "info",
  delivered: "success",
  failed: "danger",
  skipped: "neutral",
};

export const INTENT_TONE: Record<IntentStatus, Tone> = {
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

/** What the host's confirmation may still be played on (payable in payments_model.go). */
export const PAYABLE: readonly IntentStatus[] = ["requires_confirmation", "failed"];

export type TestOutcome = "fails" | "cancels" | "waits_capture" | "succeeds";

/**
 * What confirming a test intent of `amount` will do — OMAS test amounts:
 * …01 is declined, …02 is canceled, a manual-capture intent waits for its
 * capture, anything else succeeds. `amount % 100`, as the module reads it.
 */
export function testOutcome(amount: number, capture: CaptureMethod = "automatic"): TestOutcome {
  const tail = ((amount % 100) + 100) % 100;
  if (tail === 1) return "fails";
  if (tail === 2) return "cancels";
  return capture === "manual" ? "waits_capture" : "succeeds";
}

/**
 * The simulations a test intent can still take (simulate.go), so the console
 * offers only those: a claimless intent nobody holds is claimed; one a tester
 * holds is confirmed (the amount decides) or declined; anything unpaid or
 * held runs out of time. An `app` intent is the developer's from the start, so
 * it is never claimed and its confirmation is the older test-intents/confirm.
 * The module refuses whatever has moved on since (409, with the intent).
 */
export function simulations(intent: Pick<PaymentIntent, "presentment" | "status" | "claimed_at">): SimulateAction[] {
  const claimless = !!intent.presentment && intent.presentment !== "app";
  const held = !claimless || !!intent.claimed_at;
  const out: SimulateAction[] = [];
  if (claimless && !intent.claimed_at && intent.status === "requires_confirmation") out.push("claim");
  if (claimless && held && PAYABLE.includes(intent.status)) out.push("confirm");
  if (held && intent.status === "requires_confirmation") out.push("decline");
  if (intent.status === "requires_confirmation" || intent.status === "requires_capture") out.push("expire");
  return out;
}

/** The module's bounds on one intent: 100–50,000,000₮, whole tögrög. */
export const MIN_AMOUNT = 100;
export const MAX_AMOUNT = 50_000_000;
export const DESCRIPTION_MAX = 80;

/** Parses what a person typed as an amount: digits, with spaces or commas between thousands. NaN otherwise. */
export function parseAmount(raw: string): number {
  const text = raw.replace(/[\s,₮]/g, "");
  return /^\d{1,9}$/.test(text) ? Number(text) : Number.NaN;
}

/** Whether `amount` is one the module accepts. */
export const amountOk = (amount: number) => Number.isInteger(amount) && amount >= MIN_AMOUNT && amount <= MAX_AMOUNT;

/** A payload as indented JSON for the viewer; text that is not JSON as it is. */
export function prettyPayload(payload: unknown): string {
  if (payload === null || payload === undefined) return "";
  if (typeof payload === "string") {
    try {
      return JSON.stringify(JSON.parse(payload), null, 2);
    } catch {
      return payload;
    }
  }
  return JSON.stringify(payload, null, 2);
}
