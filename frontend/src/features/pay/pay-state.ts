/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The rules behind the public payment pages, kept apart from the screen so a
 * test can ask them without rendering one.
 */

/** A payment link's token: 24 characters, 144 bits (the module's claimTokenRE). */
const TOKEN = /^[A-Za-z0-9_-]{24}$/;
/** A terminal's code as printed on its sticker (the module's terminalRE). */
const CODE = /^[a-z0-9]{6,16}$/;

export function validToken(token: string | undefined): token is string {
  return typeof token === "string" && TOKEN.test(token);
}

/** The code as the module reads it: case does not matter on a sticker. */
export function normaliseCode(code: string | undefined): string | null {
  const lower = (code ?? "").toLowerCase();
  return CODE.test(lower) ? lower : null;
}

/**
 * Where a payment stands, in the four words the page has.
 *
 *  - open: nobody has picked it up yet — the QR is the thing to look at;
 *  - confirming: a phone has claimed it (or the money is moving) and the
 *    person is confirming there;
 *  - paid: the money is held or taken; refunds later do not unpay the visit;
 *  - ended: nothing will happen here any more.
 *
 * An unknown status is read as open and keeps the page polling: a status the
 * module adds later must not freeze the screen on its last known state.
 */
export type PayPhase = "open" | "confirming" | "paid" | "ended" | "failed";

export function phaseOf(payment: { status: string; claimed: boolean }): PayPhase {
  switch (payment.status) {
    case "requires_capture":
    case "succeeded":
    case "partially_refunded":
    case "refunded":
      return "paid";
    case "canceled":
    case "expired":
      return "ended";
    case "failed":
      return "failed";
    case "processing":
      return "confirming";
    default:
      return payment.claimed ? "confirming" : "open";
  }
}

/** Whether the page should keep asking. A terminal always does: a new basket can appear. */
export function keepsPolling(phase: PayPhase): boolean {
  return phase === "open" || phase === "confirming";
}

/** The ordinary gap between two looks, and the longest a failure stretches it to. */
export const POLL_MS = 3000;
export const MAX_BACKOFF_MS = 30000;

/** 3 s, then doubling per failure in a row, up to 30 s. */
export function nextDelay(failures: number): number {
  if (failures <= 0) return POLL_MS;
  return Math.min(MAX_BACKOFF_MS, POLL_MS * 2 ** Math.min(failures, 10));
}

/**
 * The address the phone should open: this deployment's own /pay/… URL, which is
 * what the app's associated domains claim (app/.well-known/apple-app-site-association).
 */
export function canonicalPayURL(origin: string, link: { token: string } | { code: string }): string {
  const base = origin.replace(/\/$/, "");
  return "token" in link ? `${base}/pay/${link.token}` : `${base}/pay/t/${link.code}`;
}

/**
 * A phone that can hold the app. A tablet is a second screen and gets the QR
 * like a computer — the same reading as src/features/auth/eid-login.tsx.
 */
export function phoneUserAgent(ua: string): boolean {
  return /iPhone|iPod/i.test(ua) || /Android.*Mobile/i.test(ua);
}

/** Only an https picture is drawn; anything else a merchant typed is not fetched. */
export function safeIcon(url: string | undefined): string {
  return typeof url === "string" && /^https:\/\/\S+$/i.test(url) ? url : "";
}
