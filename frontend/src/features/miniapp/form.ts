/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { DictionaryKey } from "@/shared/i18n";
import { describeError, errorStatus } from "@/shared/api/error";
import {
  MANIFEST_PATH,
  OMAS_MANIFEST_PATH,
  kindOf,
  type AppKind,
  type AppPatch,
  type DevApp,
  type Issue,
} from "@/features/miniapp/api/miniapp";

/*
 * The developer console's rules, as plain functions: what the settings form
 * holds, which of it changed, what to check before the server does, and what a
 * refusal means. Kept out of the components so a test can hold each one to the
 * module's own rules (modules/miniapp/model.go) without rendering anything.
 */

type Translate = (key: DictionaryKey, vars?: Record<string, string | number>) => string;

/** The settings form, as text a person edits. Lists are one per line. */
export interface SettingsValues {
  name: string;
  subtitle: string;
  icon_url: string;
  accent_color: string;
  category: string;
  entry_url: string;
  allowed_origins: string;
  scopes: string[];
  channels: string[];
  external_urls: string;
  manifest_url: string;
  privacy_url: string;
  terms_url: string;
  support_url: string;
  developer_name: string;
  developer_email: string;
}

export type SettingsField = keyof SettingsValues;

/**
 * What review exists for (sensitiveFields in http.go): where the app lives and
 * what it may ask for. Editable only in draft or after a rejection.
 */
export const SENSITIVE_FIELDS: readonly SettingsField[] = ["entry_url", "allowed_origins", "scopes", "channels", "external_urls"];

/** Whether the developer may change the app at all — an app in review or suspended is frozen. */
export const isEditable = (app: Pick<DevApp, "review_status">) => app.review_status !== "in_review" && app.review_status !== "suspended";

/** Whether the sensitive fields may change: only before approval, or after a rejection. */
export const isSensitiveEditable = (app: Pick<DevApp, "review_status">) =>
  app.review_status === "draft" || app.review_status === "rejected";

export function toValues(app: DevApp): SettingsValues {
  return {
    name: app.name,
    subtitle: app.subtitle || "",
    icon_url: app.icon_url || "",
    accent_color: app.accent_color || "",
    category: app.category,
    entry_url: app.entry_url,
    allowed_origins: (app.allowed_origins || []).join("\n"),
    scopes: [...(app.scopes || [])],
    channels: [...(app.channels || [])],
    external_urls: (app.external_urls || []).join("\n"),
    manifest_url: app.manifest_url || "",
    privacy_url: app.privacy_url || "",
    terms_url: app.terms_url || "",
    support_url: app.support_url || "",
    developer_name: app.developer_name || "",
    developer_email: app.developer_email || "",
  };
}

/** Lines (or commas) into a list: trimmed, a trailing slash dropped, empties and duplicates out. */
export function toLines(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[\n,]+/)) {
    const value = raw.trim().replace(/\/+$/, "");
    if (value && !out.includes(value)) out.push(value);
  }
  return out;
}

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value, i) => value === b[i]);
const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value) => b.includes(value));

/**
 * Only the fields that changed, in the PATCH's shape.
 *
 * Not a convenience: the server decides "this edit touches what review
 * approved" by which keys the body carries, not by whether their values
 * differ. Sending the whole form from an approved app would send its entry URL
 * unchanged and be refused as an attempt to move it (409 needs_review).
 */
export function toPatch(app: DevApp, values: SettingsValues): AppPatch {
  const before = toValues(app);
  const patch: AppPatch = {};
  const text = (field: "name" | "subtitle" | "icon_url" | "category" | "entry_url" | "developer_name" | "developer_email") => {
    if (values[field].trim() !== before[field].trim()) patch[field] = values[field].trim();
  };
  const optional = (field: "manifest_url" | "privacy_url" | "terms_url" | "support_url") => {
    if (values[field].trim() !== before[field].trim()) patch[field] = values[field].trim() || null;
  };
  text("name");
  text("subtitle");
  text("icon_url");
  if (values.accent_color.trim().toUpperCase() !== before.accent_color.trim().toUpperCase())
    patch.accent_color = values.accent_color.trim().toUpperCase();
  text("category");
  text("entry_url");
  const origins = toLines(values.allowed_origins);
  if (!sameList(origins, app.allowed_origins || [])) patch.allowed_origins = origins;
  if (!sameSet(values.scopes, app.scopes || [])) patch.scopes = [...values.scopes];
  if (!sameSet(values.channels, app.channels || [])) patch.channels = [...values.channels];
  const external = toLines(values.external_urls);
  if (!sameList(external, app.external_urls || [])) patch.external_urls = external;
  optional("manifest_url");
  optional("privacy_url");
  optional("terms_url");
  optional("support_url");
  text("developer_name");
  text("developer_email");
  return patch;
}

/** Whether the form differs from the app it started from. */
export const isDirty = (app: DevApp, values: SettingsValues) => Object.keys(toPatch(app, values)).length > 0;

/** True when a patch reaches a field only draft or rejected apps may change. */
export const touchesSensitive = (patch: AppPatch) => SENSITIVE_FIELDS.some((field) => field in patch);

/**
 * The origin of an absolute URL this platform would open, or null: https, or
 * plain http on a loopback host — the server allows that outside production,
 * and it decides; the form only refuses what no deployment would take.
 */
export function originOf(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.username || url.password) return null;
    if (url.protocol === "https:") return url.origin;
    if (url.protocol === "http:" && /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/.test(url.hostname)) return url.origin;
    return null;
  } catch {
    return null;
  }
}

const isWebURL = (raw: string) => originOf(raw) !== null;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SLUG_RE = /^[a-z0-9-]{2,32}$/;

/**
 * What the form can tell before the server does, as dictionary keys by field.
 * The server still runs every rule (validate in model.go) and its answer wins;
 * this is so the obvious mistakes are underlined while the person is still
 * looking at the field.
 */
export function validateSettings(values: SettingsValues, kind: AppKind = "miniapp"): Partial<Record<SettingsField, DictionaryKey>> {
  const errors: Partial<Record<SettingsField, DictionaryKey>> = {};
  const name = values.name.trim();
  if (!name || [...name].length > 40) errors.name = "miniapp.error.name";
  if ([...values.subtitle.trim()].length > 80) errors.subtitle = "miniapp.error.subtitle";
  if (values.icon_url.trim() && !isWebURL(values.icon_url)) errors.icon_url = "miniapp.error.url";
  if (!COLOR_RE.test(values.accent_color.trim())) errors.accent_color = "miniapp.error.color";
  // A merchant has no entry URL, origins, channels or manifest (registerMerchant
  // in http.go): what it is reviewed on is its legal pages and the operator's
  // own KYB, so those fields are neither shown nor checked.
  if (kind === "merchant") return validateCommon(values, errors);
  const entry = originOf(values.entry_url);
  if (!entry) errors.entry_url = "miniapp.error.url";
  const origins = toLines(values.allowed_origins);
  if (origins.length < 1 || origins.length > 3) errors.allowed_origins = "miniapp.error.origins_count";
  else if (origins.some((origin) => originOf(origin) !== origin.toLowerCase())) errors.allowed_origins = "miniapp.error.origin_shape";
  else if (entry && !origins.map((origin) => origin.toLowerCase()).includes(entry)) errors.allowed_origins = "miniapp.error.entry_origin";
  if (!values.scopes.includes("profile.basic")) errors.scopes = "miniapp.error.scopes";
  if (values.channels.length === 0) errors.channels = "miniapp.error.channels";
  const external = toLines(values.external_urls);
  if (external.length > 20 || external.some((url) => !isWebURL(url))) errors.external_urls = "miniapp.error.external";
  if (values.manifest_url.trim()) {
    const manifest = values.manifest_url.trim();
    if (
      !isWebURL(manifest) ||
      (entry && originOf(manifest) !== entry) ||
      !(manifest.endsWith(MANIFEST_PATH) || manifest.endsWith(OMAS_MANIFEST_PATH))
    ) {
      errors.manifest_url = "miniapp.error.manifest_url";
    }
  }
  return validateCommon(values, errors);
}

/** The fields every kind of app has: its legal pages and who made it. */
function validateCommon(values: SettingsValues, errors: Partial<Record<SettingsField, DictionaryKey>>) {
  for (const field of ["privacy_url", "terms_url"] as const) {
    if (values[field].trim() && !isWebURL(values[field])) errors[field] = "miniapp.error.url";
  }
  const support = values.support_url.trim();
  if (support && !isWebURL(support) && !/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support)) errors.support_url = "miniapp.error.support";
  if ([...values.developer_name.trim()].length > 80) errors.developer_name = "miniapp.error.developer_name";
  if (values.developer_email.trim() && !EMAIL_RE.test(values.developer_email.trim())) errors.developer_email = "miniapp.error.email";
  return errors;
}

/** The register form's checks, as dictionary keys by field. */
export function validateRegister(
  values: { slug: string; name: string; entry_url: string; developer_email: string; icon_url?: string },
  kind: AppKind = "miniapp",
) {
  const errors: Partial<Record<"slug" | "name" | "entry_url" | "developer_email" | "icon_url", DictionaryKey>> = {};
  if (!SLUG_RE.test(values.slug.trim())) errors.slug = "miniapp.error.slug";
  const name = values.name.trim();
  if (!name || [...name].length > 40) errors.name = "miniapp.error.name";
  // A merchant takes payments and is opened by nobody: it has no entry URL.
  if (kind === "miniapp" && !originOf(values.entry_url)) errors.entry_url = "miniapp.error.url";
  if (kind === "merchant" && values.icon_url?.trim() && !isWebURL(values.icon_url)) errors.icon_url = "miniapp.error.url";
  if (values.developer_email.trim() && !EMAIL_RE.test(values.developer_email.trim())) errors.developer_email = "miniapp.error.email";
  return errors;
}

/** The server's issues, first message per field. A manifest's JSON pointers keep their own paths. */
export function issuesByField(issues: readonly Issue[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) if (!(issue.path in out)) out[issue.path] = issue.message;
  return out;
}

/** The `details` a validation or not-ready refusal carries, or none. */
export function issuesOf(err: unknown): Issue[] {
  const details = (err as { body?: { details?: unknown } } | null)?.body?.details;
  return Array.isArray(details)
    ? details.filter((d): d is Issue => !!d && typeof d === "object" && typeof (d as Issue).message === "string")
    : [];
}

/** The machine code a refusal carries, if any. */
export const codeOf = (err: unknown): string | undefined => {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : undefined;
};

// Refusals the module raises by code, in the reader's language. The module
// writes its messages in Mongolian only; a code is what lets an English screen
// say the same thing, and what lets a 409 say which conflict it was instead of
// the platform's generic "conflict".
const BY_CODE: Record<string, DictionaryKey> = {
  version_conflict: "miniapp.refusal.version_conflict",
  locked_for_review: "miniapp.refusal.locked_for_review",
  needs_review: "miniapp.refusal.needs_review",
  status_locked: "miniapp.refusal.status_locked",
  slug_taken: "miniapp.refusal.slug_taken",
  not_submittable: "miniapp.refusal.not_submittable",
  not_ready: "miniapp.refusal.not_ready",
  suspended: "miniapp.refusal.suspended",
  no_secret_key: "miniapp.refusal.no_secret_key",
  not_in_review: "miniapp.refusal.not_in_review",
  already_suspended: "miniapp.refusal.already_suspended",
  note_required: "miniapp.refusal.note_required",
  maintenance: "miniapp.refusal.maintenance",
  channel_unavailable: "miniapp.refusal.channel_unavailable",
  consent_required: "miniapp.refusal.consent_required",
  // The sandbox, payments and layouts (the module's 1.2.0).
  no_webhook: "miniapp.refusal.no_webhook",
  user_not_found: "miniapp.refusal.user_not_found",
  too_many_test_users: "miniapp.refusal.too_many_test_users",
  directory_unavailable: "miniapp.refusal.directory_unavailable",
  merchant_unavailable: "miniapp.refusal.merchant_unavailable",
  already_processed: "miniapp.refusal.already_processed",
  in_progress: "miniapp.refusal.in_progress",
  expired: "miniapp.refusal.expired",
  not_draft: "miniapp.refusal.not_draft",
  not_archived: "miniapp.refusal.not_archived",
  // API keys, webhook endpoints and the sandbox's simulation (1.8.0–1.10.0);
  // their words are src/shared/i18n/addons/miniappKeys.ts.
  fresh_sign_in_unavailable: "miniapp.keys.refusal.fresh_sign_in_unavailable",
  ip_allowlist_unavailable: "miniapp.keys.refusal.ip_allowlist_unavailable",
  permission_required: "miniapp.keys.refusal.permission_required",
  name_taken: "miniapp.keys.refusal.name_taken",
  too_many_keys: "miniapp.keys.refusal.too_many_keys",
  scopes_immutable: "miniapp.keys.refusal.scopes_immutable",
  key_not_active: "miniapp.keys.refusal.key_not_active",
  too_many_endpoints: "miniapp.endpoints.refusal.too_many_endpoints",
  environment_mismatch: "miniapp.endpoints.refusal.environment_mismatch",
  live_only: "miniapp.endpoints.refusal.live_only",
  live_intent: "miniapp.sandbox.refusal.live_intent",
  not_a_test_user: "miniapp.sandbox.refusal.not_a_test_user",
  not_claimless: "miniapp.sandbox.refusal.not_claimless",
  not_claimed: "miniapp.sandbox.refusal.not_claimed",
  not_expirable: "miniapp.sandbox.refusal.not_expirable",
  nothing_pending: "miniapp.sandbox.refusal.nothing_pending",
  already_claimed: "miniapp.sandbox.refusal.already_claimed",
  too_many_open_claims: "miniapp.sandbox.refusal.too_many_open_claims",
  terminal_disabled: "miniapp.sandbox.refusal.terminal_disabled",
  terminal_busy: "miniapp.sandbox.refusal.terminal_busy",
  pay_url_unavailable: "miniapp.sandbox.refusal.pay_url_unavailable",
  dashboard_unavailable: "miniapp.sandbox.refusal.dashboard_unavailable",
};

/** What a failed mini app request says on screen. */
export function describeMiniappError(err: unknown, t: Translate, fallback?: string): string {
  const code = codeOf(err);
  const issues = issuesOf(err);
  // "Not ready" with what is missing: the list is the answer, so it is said.
  if (code === "not_ready" && issues.length > 0) return `${t(BY_CODE.not_ready)} ${issues.map((issue) => issue.message).join(" · ")}`;
  if (code && BY_CODE[code]) return t(BY_CODE[code]);
  // A 400 with issues: the first issue is the useful part, as the module wrote it.
  if (errorStatus(err) === 400 && issues.length > 0) return issues[0].message;
  return describeError(err, t, fallback);
}

/** One line of the submit checklist. */
export interface CheckItem {
  key: "manifest" | "privacy" | "terms" | "support" | "webhook" | "live_secret";
  ok: boolean;
  /** Which editor tab fixes it. */
  tab: "manifest" | "settings" | "endpoints" | "keys";
}

/**
 * submitIssues (model.go), as a checklist a developer can see before pressing
 * submit: proof of the origin, the three pages a person reads before trusting
 * an app, a webhook when the app takes payments, and a live secret to run on.
 */
export function checklist(app: DevApp): CheckItem[] {
  const merchant = kindOf(app) === "merchant";
  // A merchant proves no origin (it has none people open) and always needs a
  // webhook — submitIssues in model.go, read the same way.
  const items: CheckItem[] = merchant ? [] : [{ key: "manifest", ok: !!app.manifest_checked_at, tab: "manifest" }];
  items.push(
    { key: "privacy", ok: !!app.privacy_url, tab: "settings" },
    { key: "terms", ok: !!app.terms_url, tab: "settings" },
    { key: "support", ok: !!app.support_url, tab: "settings" },
  );
  if (merchant || app.scopes.includes("payments")) items.push({ key: "webhook", ok: !!app.webhook_url, tab: "endpoints" });
  // The app's original live secret, still what submission asks for (submitIssues).
  items.push({ key: "live_secret", ok: app.has_live_secret, tab: "keys" });
  return items;
}

/**
 * A manifest that passes the cross-check for this app as it stands: its slug,
 * live client id, verification token, entry and origins. A starting point the
 * developer completes — the icon and legal links are theirs to point at — and
 * publishes at `<origin>/.well-known/gerege-miniapp.json`.
 */
export function manifestTemplate(app: DevApp): Record<string, unknown> {
  const origin = originOf(app.entry_url) || app.allowed_origins[0] || "";
  const manifest: Record<string, unknown> = {
    omas_version: "1.0",
    slug: app.slug,
    client_id: app.live_client_id,
    version: app.manifest_version || "1.0.0",
    name: { mn: app.name },
    category: app.category,
    developer: { name: app.developer_name || app.name, email: app.developer_email || "dev@example.mn" },
    entry: app.entry_url,
    origins: app.allowed_origins,
    icons: [{ src: app.icon_url || `${origin}/icon-512.png`, size: 512 }],
    accent_color: app.accent_color,
    scopes: app.scopes,
    bridge: { min_version: 1, methods: app.bridge_methods ?? ["ready", "getContext", "close"] },
    external_urls: app.external_urls,
    channels: app.channels,
    legal: {
      privacy_url: app.privacy_url || `${origin}/privacy`,
      terms_url: app.terms_url || `${origin}/terms`,
      support_url: app.support_url && app.support_url.startsWith("https://") ? app.support_url : `${origin}/support`,
    },
    verification: app.verification_token,
  };
  if (app.subtitle) manifest.subtitle = { mn: app.subtitle };
  if (app.webhook_url) manifest.webhook_url = app.webhook_url;
  return manifest;
}

/** Where the manifest will be looked for when no manifest URL is set. */
export function manifestLocation(app: DevApp): string {
  if (app.manifest_url) return app.manifest_url;
  const origin = originOf(app.entry_url);
  return origin ? `${origin}${MANIFEST_PATH}` : MANIFEST_PATH;
}
