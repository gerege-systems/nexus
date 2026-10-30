/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { PublicApp } from "@/features/miniapp/api/miniapp";

/**
 * Opening a mini app in a new browsing context, without a popup blocker
 * eating it.
 *
 * A browser lets a page open a window only inside the click that asked for
 * it; the launch code arrives a network round trip later, outside that click,
 * and a `window.open` made then is blocked. So the window is reserved in the
 * click — blank, and cut off from this page at once (`opener = null`, so the
 * mini app can never script the shell that opened it) — and sent to the
 * entry URL when the code arrives. If the browser refused even the blank
 * window, the caller shows the URL as a link instead: the code is good for a
 * minute, and a tap on a link is a click of its own.
 */
export function reserveWindow(): Window | null {
  let target: Window | null = null;
  try {
    target = window.open("", "_blank");
  } catch {
    return null;
  }
  if (target) {
    try {
      target.opener = null;
    } catch {
      /* some browsers make opener read-only; noreferrer on the fallback link covers them */
    }
  }
  return target;
}

/** Sends a reserved window to `url`. False when there is no window to send — the caller then offers a link. */
export function sendTo(target: Window | null, url: string): boolean {
  if (!target || target.closed) return false;
  try {
    target.location.replace(url);
    return true;
  } catch {
    return false;
  }
}

/** Closes a reserved window that will not be used (the launch failed, or needs consent first). */
export function release(target: Window | null) {
  try {
    if (target && !target.closed) target.close();
  } catch {
    /* already gone */
  }
}

/** The scopes that still need the person's yes before the app may open. */
export function pendingConsent(app: Pick<PublicApp, "consent_scopes" | "granted_scopes">): string[] {
  return (app.consent_scopes || []).filter((scope) => !(app.granted_scopes || []).includes(scope));
}
