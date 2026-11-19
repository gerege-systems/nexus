/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The one function every frontend API call goes through. Before it, each
// client carried its own fetch wrapper and they disagreed on small things —
// which header wins, what a 401 throws, whether a proxy's HTML error page is
// survivable — so a fix to one never reached the others.

import { apiBase } from "@/shared/api/base";
import { reportUnauthorized } from "@/shared/api/unauthorized";

export { setUnauthorizedHandler, type UnauthorizedHandler } from "@/shared/api/unauthorized";

/**
 * A refused call: the API's message, the status, and the platform's `code` and
 * whole `body` when it sent them. Some refusals carry the answer beside the
 * message (a validation error's fields, the version a conflicting edit lost
 * to), and a screen that keys on `code` must not parse prose.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly body?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Every 401. A distinct class so a screen decides whether to show the sign-in
 * form with `instanceof`, not a status number it might misremember.
 */
export class Unauthorized extends ApiError {
  constructor(message: string, code?: string, body?: Record<string, unknown>) {
    super(message, 401, code, body);
    this.name = "Unauthorized";
  }
}

export interface RequestOptions extends RequestInit {
  /** Replaces the API address, for the few calls that go to another origin. */
  base?: string;
  /** How to read a 2xx answer. "response" hands back the Response unchecked, errors included. */
  as?: "json" | "blob" | "text" | "response";
  /**
   * How long to wait for the answer to start, in milliseconds: REQUEST_TIMEOUT_MS
   * when left out. `false` waits as long as it takes, and is the call exactly as
   * fetch would make it.
   */
  timeout?: number | false;
}

/**
 * How long a call waits for the server's answer before it is given up.
 *
 * Above the API's own write deadline (backend internal/server writeTimeout,
 * 40 s — sized for the e-ID long poll; the assistant ends itself at 30 s
 * inside it), so the server has answered, or closed the connection, first.
 * What this ends is a call nothing is going to answer: a connection that went
 * quiet, a proxy that holds it open — where a screen used to stay on its
 * spinner for ever.
 *
 * The clock stops when the answer starts (its headers): a long download is the
 * link's time, not a failure. A file on its way up is the link's time as well,
 * and its callers pass `timeout: false`. So does a server render: React
 * answers two identical fetches of one render with one only when neither
 * carries a signal, and the limit is a signal.
 */
export const REQUEST_TIMEOUT_MS = 60_000;

/**
 * fetch, given up when no answer has started within `timeout` milliseconds.
 *
 * Giving up rejects with a TimeoutError, not the AbortError of a caller's own
 * cancel: screens ignore that one, and a call nothing answered has to be said
 * (describeError reads it as the network's line). The caller's cancel is
 * passed through with its reason, and still reaches the reading of the body.
 */
async function fetchWithin(url: string, init: RequestInit, timeout: number | false): Promise<Response> {
  if (timeout === false) return fetch(url, init);

  const callers = init.signal;
  const limit = new AbortController();
  const cancel = () => limit.abort(callers?.reason);
  if (callers?.aborted) cancel();
  else callers?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    limit.abort();
  }, timeout);
  try {
    return await fetch(url, { ...init, signal: limit.signal });
  } catch (err) {
    throw timedOut ? new DOMException("the request timed out", "TimeoutError") : err;
  } finally {
    clearTimeout(timer);
    callers?.removeEventListener("abort", cancel);
  }
}

/**
 * Asks the person to sign in again and answers whether they did.
 *
 * A dangerous action (a live key, a payout account — nexus.RequireFreshSignIn)
 * is refused 403 `fresh_sign_in_required` when the session is old. The shell
 * registers a handler (src/features/auth/FreshSignInSheet) that opens the sign-in
 * sheet; `request()` then sends the same request once more, so the screen that
 * made it never learns there was a step in between. Without a handler — a
 * server render, a test, a page outside the shell — the refusal is thrown as
 * any other.
 */
export type FreshSignInHandler = () => Promise<boolean>;

export const FRESH_SIGN_IN_REQUIRED = "fresh_sign_in_required";

let freshSignInHandler: FreshSignInHandler | null = null;
// One sheet for every request refused at the same moment: a screen that loads
// three things behind the step-up must not stack three dialogs.
let freshSignInAsking: Promise<boolean> | null = null;

/** Registers (or, with null, removes) the shell's fresh sign-in handler. */
export function setFreshSignInHandler(handler: FreshSignInHandler | null): void {
  freshSignInHandler = handler;
}

function askFreshSignIn(handler: FreshSignInHandler): Promise<boolean> {
  if (!freshSignInAsking) {
    freshSignInAsking = handler()
      .catch(() => false)
      .finally(() => {
        freshSignInAsking = null;
      });
  }
  return freshSignInAsking;
}

export async function request<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await send<T>(path, options);
  } catch (err) {
    // An ended session: the shell, when it has registered, sends the person to sign in (the error is thrown all the same).
    if (err instanceof Unauthorized) reportUnauthorized(path, options.base);
    const handler = freshSignInHandler;
    if (!(err instanceof ApiError) || err.status !== 403 || err.code !== FRESH_SIGN_IN_REQUIRED || !handler) throw err;
    // Once: a second refusal after a sign-in that "worked" is an answer, and
    // asking again would be a loop.
    if (!(await askFreshSignIn(handler))) throw err;
    return send<T>(path, options);
  }
}

/**
 * The error for a refused (non-2xx) response. Text first, JSON if it parses: a
 * proxy's HTML 502 is not the API's answer, and the status is the only thing
 * worth reporting from it. Exported for the downloads that read the Response
 * themselves (the filename lives in a header) and must refuse the same way.
 */
export async function refusal(res: Response): Promise<ApiError> {
  const text = await res.text().catch(() => "");
  let body: Record<string, unknown> | undefined;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed;
  } catch {
    /* not JSON */
  }
  // The platform answers {"error": …}; an app that mounts an existing
  // service answers in that service's dialect (the kiosk's is {"message": …}).
  const message = [body?.error, body?.message].find((m) => typeof m === "string" && m) as string | undefined;
  const code = typeof body?.code === "string" ? body.code : undefined;
  return res.status === 401
    ? new Unauthorized(message ?? "request failed with 401", code, body)
    : new ApiError(message ?? `request failed with ${res.status}`, res.status, code, body);
}

async function send<T>(path: string, options: RequestOptions): Promise<T> {
  const { base = apiBase(), as = "json", timeout = REQUEST_TIMEOUT_MS, headers: given, ...init } = options;

  // Server-owned content (menu labels, app store copy) is translated by the
  // API, so every request carries the locale the user picked. Storage can be
  // blocked (private mode, site data disabled), and a request must not fail
  // over a preference; on the server there is no window at all.
  let locale = "mn";
  try {
    if (typeof window !== "undefined") locale = window.localStorage.getItem("locale") || "mn";
  } catch {
    /* storage blocked: default locale */
  }

  // Headers, not a plain object: names are case-insensitive, so a caller's
  // "content-type" replaces ours instead of sitting beside it.
  const headers = new Headers(given);
  if (!headers.has("Accept-Language")) headers.set("Accept-Language", locale);
  // Only a string body is known to be JSON: FormData needs fetch to write the
  // multipart boundary itself, and a Blob brings its own type.
  if (typeof init.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const res = await fetchWithin(
    base + path,
    {
      // The session is a cookie, and fetch does not send one unless told to.
      credentials: "include",
      ...init,
      headers,
    },
    timeout,
  );

  if (as === "response") return res as T;

  if (!res.ok) {
    throw await refusal(res);
  }

  if (as === "blob") return (await res.blob()) as T;
  if (as === "text") return (await res.text()) as T;
  // 204 carries no body by definition, and an empty 200 is the same answer;
  // parsing either would throw on success.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
