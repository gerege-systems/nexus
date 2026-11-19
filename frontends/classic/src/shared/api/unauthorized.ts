/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// When the session ends after the shell has mounted, the next API call answers
// 401 and every screen would show its own inline error with no way on. The
// shell registers one handler (src/shell/use-session-expiry.ts) that sends the
// person to sign in; request() reports each 401 here. Without a handler — a
// public page, a server render, a test — nothing changes.

export type UnauthorizedHandler = () => void;

let handler: UnauthorizedHandler | null = null;
// A burst of calls refused together (a screen loads several things) must
// redirect once. Registering a handler again — the shell does, once the person
// is signed in — re-arms it.
let reported = false;

/** Registers (or, with null, removes) the shell's expired-session handler. */
export function setUnauthorizedHandler(next: UnauthorizedHandler | null): void {
  handler = next;
  reported = false;
}

/**
 * Called by request() with a 401. The sign-in calls themselves (`/auth/…`: a
 * wrong code answers 401 too) and calls to another origin are not about this
 * session.
 */
export function reportUnauthorized(path: string, base?: string): void {
  if (!handler || reported || base !== undefined || path.startsWith("/auth/")) return;
  reported = true;
  handler();
}
