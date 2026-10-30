/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The mini app platform's second set of console routes: the developer's
// sandbox (webhook outbox, test users, test payments), analytics, the
// operator's per-app limits and the launcher's home-screen layouts.
//
// A file of its own rather than more of src/features/miniapp/api/miniapp.ts: these routes
// arrived with the module's 1.2.0 (devtools.go, analytics.go, layout_http.go,
// conformance.go in geregeapp.mn's modules/miniapp), and a deployment on an
// older module answers every one of them 404. The screens that call them say
// so instead of failing the editor the older routes still serve.

import { request } from "../../../shared/api/client";
import type { DevApp, Environment, PublicApp } from "./miniapp";

/** `nexus.ListPage`: a page of items, and the cursor of the next one when there is one. */
export interface Page<T> {
  items: T[];
  next_cursor?: string;
}

// ------------------------------------------------------------------ webhooks

export const DELIVERY_STATUSES = ["pending", "delivered", "failed", "skipped"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

/** One event in the app's outbox and how its delivery went (devtools_store.go Delivery). */
export interface Delivery {
  id: string;
  type: string;
  environment: Environment;
  livemode: boolean;
  object_id: string | null;
  status: DeliveryStatus;
  attempts: number;
  next_attempt_at: string | null;
  last_status_code: number | null;
  last_error: string | null;
  delivered_at: string | null;
  created_at: string;
  /** The signed body exactly as it was (or will be) sent. */
  payload: unknown;
  /**
   * Since the module's 1.9.0 (one delivery per endpoint): the endpoint whose
   * delivery the fields above describe, null when no endpoint took the event.
   */
  endpoint_id?: string | null;
}

export interface DeliveryQuery {
  status?: DeliveryStatus;
  environment?: Environment;
  /** One endpoint's deliveries alone (1.9.0). */
  endpoint_id?: string;
  /** One event type (1.9.0). */
  type?: string;
  cursor?: string;
  limit?: number;
}

/** The answer to "send a test event": how this one attempt went, and the outbox row it left. */
export interface WebhookTestResult {
  event_id: string;
  ok: boolean;
  status_code: number | null;
  error: string | null;
  duration_ms: number;
  delivery: Delivery;
}

// --------------------------------------------------------------- test users

export interface TestUser {
  user_id: string;
  note: string;
  added_by: string | null;
  created_at: string;
  /** From the organisation's directory, when the tester is one of its members. */
  name?: string;
  email?: string;
}

export interface TestUsers {
  items: TestUser[];
  /** The most testers one app may have (maxTestUsers). */
  limit: number;
}

// ------------------------------------------------------------ test payments

export const INTENT_STATUSES = [
  "requires_confirmation",
  "processing",
  "requires_capture",
  "succeeded",
  "partially_refunded",
  "refunded",
  "canceled",
  "expired",
  "failed",
] as const;
export type IntentStatus = (typeof INTENT_STATUSES)[number];
export type CaptureMethod = "automatic" | "manual";

/** A payment intent as the app's own API shows it (payments_model.go intentView). */
export interface PaymentIntent {
  id: string;
  object: string;
  status: IntentStatus;
  amount: number;
  currency: string;
  description: string;
  reference: string | null;
  user_ref: string;
  livemode: boolean;
  capture_method: CaptureMethod;
  refunded_amount: number;
  failure_code: string | null;
  expires_at: string;
  capture_before: string | null;
  confirmed_at: string | null;
  created_at: string;
  metadata: Record<string, string>;
  // Since the module's 1.7.0 (merchant payments); an older module omits them.
  /** How the person reaches it: inside a mini app (`app`), or claimless — a QR, a redirect, a terminal's sticker. */
  presentment?: Presentment;
  /** The terminal's id, for a terminal intent. */
  terminal?: string | null;
  sub_merchant?: string | null;
  return_url?: string | null;
  /** When a person (a tester, in the sandbox) took a claimless intent; null while nobody has. */
  claimed_at?: string | null;
}

export const PRESENTMENTS = ["app", "qr", "redirect", "terminal"] as const;
export type Presentment = (typeof PRESENTMENTS)[number];

/** A claimless intent as it is created: the link a phone opens, which only this answer carries. */
export type ClaimlessIntent = PaymentIntent & { pay_url: string };

export interface TestIntentInput {
  amount: number;
  description: string;
  reference?: string;
  capture_method?: CaptureMethod;
  // A claimless test intent (the module's 1.10.0); `app` (the default) is payable by the developer.
  presentment?: Presentment;
  terminal_id?: string;
  return_url?: string;
}

/** The person's side of a test payment, played from the console (simulate.go). */
export const SIMULATE_ACTIONS = ["claim", "confirm", "decline", "expire"] as const;
export type SimulateAction = (typeof SIMULATE_ACTIONS)[number];

/** A terminal as the sandbox needs it: to put a claimless intent on, and to tap. */
export interface SandboxTerminal {
  id: string;
  code: string;
  label: string;
  location: string;
  status: string;
}

// ---------------------------------------------------------------- analytics

/** One set of counters, for a day (`date`) or for the whole range. MNT amounts are integers. */
export interface Stats {
  date?: string;
  launches: number;
  unique_persons: number;
  consents_granted: number;
  consents_revoked: number;
  payments: Partial<Record<IntentStatus, number>>;
  captured_amount: number;
  refunded_amount: number;
}

export interface AnalyticsQuery {
  /** Ulaanbaatar dates, YYYY-MM-DD, both included. */
  from?: string;
  to?: string;
  environment?: Environment;
}

export interface AppAnalytics {
  app_id: string;
  slug: string;
  from: string;
  to: string;
  timezone: string;
  environment: Environment;
  currency: string;
  totals: Stats;
  /** Every day of the range, zero days included. */
  days: Stats[];
}

export interface OrgAnalytics {
  from: string;
  to: string;
  timezone: string;
  environment: Environment;
  currency: string;
  apps: { app_id: string; slug: string; name: string; totals: Stats }[];
}

// ------------------------------------------------------------------ layouts

export const SECTION_TYPES = ["banner", "featured", "grid", "category", "categories"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];
export type LayoutStatus = "draft" | "published" | "archived";

/**
 * One picture of a banner section. It opens `app` (a slug, checked at
 * publication like every other slug) or `url` (https only), never both, or
 * nothing. `image_url` is https or a path under the shell's `/brand/`.
 */
export interface Banner {
  id: string;
  image_url: string;
  title?: string;
  subtitle?: string;
  app?: string;
  url?: string;
}

/**
 * A «тун удахгүй» tile: a service announced before it is a mini app. It lives
 * only in the layout — no app row — so the operator swaps it for the real
 * app's slug the day that one is published.
 */
export interface SoonItem {
  id: string;
  title: string;
  icon_url: string;
}

/** One block of the home screen as the operator stores it: slugs, category codes, banners, soon tiles. */
export interface LayoutSection {
  id: string;
  type: SectionType;
  title?: string;
  items?: string[];
  category?: string;
  columns?: number;
  limit?: number;
  /** A banner section's pictures, and nobody else's. */
  banners?: Banner[];
  /** Featured, grid and category sections only. */
  soon?: SoonItem[];
}

export interface Layout {
  id: string;
  version: number;
  status: LayoutStatus;
  sections: LayoutSection[];
  note: string;
  created_by: string | null;
  updated_by: string | null;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryTile {
  category: string;
  title: string;
  count: number;
}

/**
 * A banner as the launcher draws it: the app it opens (dropped by the server
 * when this person cannot launch it), or a page, or neither. `image_url` is as
 * stored — a `/brand/` path resolves against the shell's own origin.
 */
export interface ResolvedBanner {
  id: string;
  image_url: string;
  title: string;
  subtitle: string;
  app: PublicApp | null;
  url: string;
}

/**
 * A section as a person's launcher draws it: apps, not slugs. Empty sections
 * are dropped by the server; soon tiles count as something, so a section of
 * only soon tiles stays.
 */
export interface ResolvedSection {
  id: string;
  type: SectionType;
  title: string;
  category?: string;
  columns?: number;
  apps?: PublicApp[];
  soon?: SoonItem[];
  categories?: CategoryTile[];
  banners?: ResolvedBanner[];
}

export interface PersonLayout {
  /** The published version, or null for the default layout. */
  version: number | null;
  default?: boolean;
  sections: ResolvedSection[];
}

// ---------------------------------------------------------------- the calls

const enc = encodeURIComponent;
const app = (id: string) => `/miniapp/dev/apps/${enc(id)}`;
const layout = (id: string) => `/miniapp/review/layouts/${enc(id)}`;

/** `?a=1&b=2` from the defined, non-empty values, in the order given; "" when there are none. */
export function queryString(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

const post = (body?: unknown): RequestInit => ({ method: "POST", ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const miniappConsoleApi = {
  // ------------------------------------------------------------ presence
  /**
   * Whether this deployment serves the module at all — the developer site's
   * «Mini апп ба төлбөр» card asks before it offers anything. A route that was
   * never mounted answers 404; a workspace that has not installed the module
   * answers 401/403, and that still means there is a module to install. A
   * request that never got an answer says nothing either way, so it hides.
   */
  served: () =>
    request<unknown>("/miniapp/dev/apps").then(
      () => true,
      (err: unknown) => {
        const status = (err as { status?: number } | null)?.status;
        return typeof status === "number" && status !== 404;
      },
    ),

  // ---------------------------------------------------- developer: webhooks
  deliveries: (id: string, q: DeliveryQuery = {}) =>
    request<Page<Delivery>>(
      `${app(id)}/webhook/deliveries${queryString({ status: q.status, environment: q.environment, endpoint_id: q.endpoint_id, type: q.type, limit: q.limit, cursor: q.cursor })}`,
    ),
  /**
   * 202: due now with a fresh retry cycle; the delivery job sends it within the
   * minute. To one endpoint, or (none named) to every endpoint it is owed to.
   * 409 `no_webhook` without one, `environment_mismatch` across environments.
   */
  redeliver: (id: string, eventId: string, endpointId?: string) =>
    request<Delivery>(`${app(id)}/webhook/deliveries/${enc(eventId)}/retry${queryString({ endpoint_id: endpointId })}`, post()),
  /** Sends a signed `webhook.test` while the request waits. Rate limited. */
  webhookTest: (id: string) => request<WebhookTestResult>(`${app(id)}/webhook/test`, post()),

  // -------------------------------------------------- developer: test users
  testUsers: (id: string) => request<TestUsers>(`${app(id)}/test-users`),
  /** By e-mail of an active member of this organisation; 404 `user_not_found` otherwise. */
  addTestUser: (id: string, input: { email: string; note?: string }) => request<TestUser>(`${app(id)}/test-users`, post(input)),
  removeTestUser: (id: string, userId: string) => request<void>(`${app(id)}/test-users/${enc(userId)}`, { method: "DELETE" }),

  // ----------------------------------------------- developer: test payments
  testIntents: (id: string, cursor?: string) => request<Page<PaymentIntent>>(`${app(id)}/test-intents${queryString({ cursor })}`),
  /** A claimless presentment answers with its `pay_url` (ClaimlessIntent). */
  createTestIntent: (id: string, input: TestIntentInput) =>
    request<PaymentIntent | ClaimlessIntent>(`${app(id)}/test-intents`, post(input)),
  /** Plays the host's payment sheet: the amount decides (…01 fails, …02 cancels). 409 carries `payment_intent`. */
  confirmTestIntent: (id: string, intentId: string) => request<PaymentIntent>(`${app(id)}/test-intents/${enc(intentId)}/confirm`, post()),
  /**
   * The person's side, from the console (1.10.0): a tester claims (as
   * `test_user_id`, or the caller), confirms, declines, or time runs out — with
   * the same events a phone would cause. Test intents only (409 `live_intent`).
   */
  simulate: (id: string, intentId: string, action: SimulateAction, testUserId?: string) =>
    request<PaymentIntent>(
      `${app(id)}/test-intents/${enc(intentId)}/simulate`,
      post({ action, ...(testUserId ? { test_user_id: testUserId } : {}) }),
    ),
  /** A tester's phone at the sticker: the terminal's open test intent claimed. 404 `nothing_pending` without one. */
  simulateTap: (id: string, terminalId: string, testUserId?: string) =>
    request<PaymentIntent>(`${app(id)}/terminals/${enc(terminalId)}/simulate-tap`, post(testUserId ? { test_user_id: testUserId } : {})),
  /** The app's terminals, for the sandbox to put a test intent on (the terminal screens are their own file). */
  terminals: (id: string) => request<{ data: SandboxTerminal[] }>(`${app(id)}/terminals`),

  // --------------------------------------------------- developer: analytics
  appAnalytics: (id: string, q: AnalyticsQuery = {}) =>
    request<AppAnalytics>(`${app(id)}/analytics${queryString({ from: q.from, to: q.to, environment: q.environment })}`),
  analytics: (q: AnalyticsQuery = {}) =>
    request<OrgAnalytics>(`/miniapp/dev/analytics${queryString({ from: q.from, to: q.to, environment: q.environment })}`),

  // ------------------------------------------------------ operator: limits
  /** The most one payment intent may be, 100–50,000,000₮; null clears it (the ledger's own ceiling). */
  setLimits: (id: string, maxAmount: number | null) =>
    request<DevApp>(`/miniapp/review/apps/${enc(id)}/limits`, { method: "PUT", body: JSON.stringify({ max_amount: maxAmount }) }),

  // ----------------------------------------------------- operator: layouts
  layouts: () => request<{ layouts: Layout[] | null }>("/miniapp/review/layouts"),
  layout: (id: string) => request<Layout>(layout(id)),
  createLayout: (input: { sections: LayoutSection[]; note?: string }) => request<Layout>("/miniapp/review/layouts", post(input)),
  /** Drafts only (409 `not_draft`). Absent fields stay as they are. */
  updateLayout: (id: string, input: { sections?: LayoutSection[]; note?: string }) =>
    request<Layout>(layout(id), { method: "PATCH", body: JSON.stringify(input) }),
  deleteLayout: (id: string) => request<void>(layout(id), { method: "DELETE" }),
  /** 400 `validation_error` with `details` at `sections[i].items[j]` when a slug names no published app. */
  publishLayout: (id: string) => request<Layout>(`${layout(id)}/publish`, post()),
  /** Archived versions only; re-published as a new version. */
  rollbackLayout: (id: string) => request<Layout>(`${layout(id)}/rollback`, post()),
  previewLayout: (id: string, channel?: string) => request<PersonLayout>(`${layout(id)}/preview${queryString({ channel })}`),

  // ------------------------------------------------------------- the person
  personLayout: (channel = "web") => request<PersonLayout>(`/miniapp/layout${queryString({ channel })}`),
};
