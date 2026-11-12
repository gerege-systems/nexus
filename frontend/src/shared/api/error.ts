/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { DictionaryKey } from "@/shared/i18n";

/**
 * What a failed request says on screen.
 *
 * `request()` throws the API's own text as the error message, and for a long
 * time every screen rendered it: `err instanceof Error ? err.message : …`. The
 * API writes for a log, not a person — its 401 body is literally
 * "unauthorized", its 403 "your role may not use this app" — so a Mongolian
 * screen showed English in a red box whenever a session expired.
 *
 * The rule here: a status the platform can explain gets the explanation in the
 * reader's language. A 400 keeps the API's text, because that one is the
 * validation detail ("the e-mail address, password or code was not right") and
 * replacing it with "something went wrong" would hide the only useful part.
 * Anything else falls back to what the screen wanted to say, then to the
 * generic line.
 */

type Translate = (key: DictionaryKey, vars?: Record<string, string | number>) => string;

type Failure = { status?: number; code?: string; message?: string; name?: string; body?: Record<string, unknown> };

const BY_STATUS: Record<number, DictionaryKey> = {
  401: "base.error.unauthorized",
  403: "base.error.forbidden",
  404: "base.error.not_found",
  409: "base.error.conflict",
  429: "base.error.rate_limited",
};

// A `code` the platform sends is more specific than the status it rides on:
// sign_in_method_disabled is a 403, but "you may not do this" is not what a
// person whose deployment closed that way in needs to read.
const BY_CODE: Record<string, DictionaryKey> = {
  sign_in_method_disabled: "auth.message.sign_in_method_disabled",
  second_factor_invalid: "auth.message.code_invalid",
  login_challenge_expired: "auth.message.challenge_expired",
  register_taken: "me.error.register_taken",
  not_founder: "me.error.not_founder",
  already_scheduled: "me.error.already_scheduled",
  sole_admin: "me.error.sole_admin",
  slug_taken: "me.error.slug_taken",
  slug_invalid: "me.field.found_slug_hint",
  not_representative: "me.error.not_representative",
  no_eid: "me.error.no_eid",
  // Reached only when the sign-in sheet was closed (or there is no shell to
  // open it): request() otherwise retries after a fresh sign-in.
  fresh_sign_in_required: "auth.fresh.required",
  sandbox_tenant: "me.error.sandbox_tenant",
  // Asking to join (backend person askRefusalCodes).
  no_such_organisation: "me.join.no_such",
  not_accepting_members: "me.join.closed",
  already_member: "me.join.already_member",
  email_unverified: "details.org_email.unverified",
  eid_vouched: "details.eid_vouched",
  no_register: "details.eid_refresh.no_register",
  already_asked: "me.join.already_asked",
  // The assistant could not answer (backend workspace/ai fail.go).
  ai_balance: "ai.error.balance",
  ai_key: "ai.error.key",
  ai_busy: "ai.error.busy",
  ai_unavailable: "ai.error.unavailable",
};

/** The reader's sentence for a failure's machine-readable code, if one is known. */
export function describeCode(err: unknown, t: Translate): string | undefined {
  const code = (err as Failure | null)?.code;
  // Its own keys only: the code is the server's text, and "constructor" would otherwise answer with Object's.
  const key = typeof code === "string" && Object.prototype.hasOwnProperty.call(BY_CODE, code) ? BY_CODE[code] : undefined;
  return key ? t(key) : undefined;
}

/** The HTTP status a thrown request carried, if any. */
export function errorStatus(err: unknown): number | undefined {
  const status = (err as Failure | null)?.status;
  return typeof status === "number" ? status : undefined;
}

/** True when the failure is the session being gone, not the request being wrong. */
export function isUnauthorized(err: unknown): boolean {
  return errorStatus(err) === 401;
}

/**
 * The message a screen shows for `err`.
 *
 * `fallback` is the screen's own line for this action ("Could not save the
 * role") and wins over the generic text, but not over a status the platform
 * can explain better.
 */
export function describeError(err: unknown, t: Translate, fallback?: string): string {
  const failure = (err ?? {}) as Failure;
  const status = typeof failure.status === "number" ? failure.status : undefined;

  const byCode = describeCode(err, t);
  if (byCode) return byCode;

  if (status !== undefined) {
    const key = BY_STATUS[status];
    if (key) return t(key);
    // A write refused while Maintenance is on (backend auth.RefuseIfReadOnly) is a 503 that says so beside
    // its message: that message is the operator's own words for the people waiting, not a server fault.
    const maintenance = failure.body?.maintenance as { active?: unknown } | undefined;
    if (status === 503 && maintenance?.active === true && failure.message) return failure.message;
    if (status >= 500) return t("base.error.server");
    // 400/422: the API said what was wrong with the input. That is the message.
    // request() words a refusal with no server message "request failed with <status>":
    // that is ours, not the server's, so it is not shown.
    if (status >= 400 && failure.message && !/^request failed with \d+$/.test(failure.message)) {
      return failure.message;
    }
    return fallback || t("base.message.error");
  }

  // fetch() itself rejected: no status, a TypeError, the network is the reason.
  // So it is when request() gave the call up unanswered (its TimeoutError).
  const unanswered = failure.name === "TypeError" || failure.name === "TimeoutError";
  if (unanswered || /failed to fetch|networkerror|load failed/i.test(failure.message || "")) {
    return t("base.error.network");
  }

  return fallback || t("base.message.error");
}
