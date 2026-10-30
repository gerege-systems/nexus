/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An app's webhook endpoints (the module's 1.9.0, modules/miniapp/endpoints*.go
// in geregeapp.mn; docs/developer-platform.md §5.2): up to five per environment,
// each with its own event filter, its own signing secret (rotated with a day's
// overlap) and its own delivery log, turned off by the module after five days
// of failing.
//
// Endpoint №1 (`legacy`) is the app's webhook_url as it was before there could
// be more than one: one URL and one secret for both environments, so changing
// its URL or secret here changes it in both, as POST /webhook always did.
//
// Creating and rotating answer with the secret once. A deployment on an older
// module answers 404 and the tab falls back to the single webhook (WebhookTab).

import { request } from "../../../shared/api/client";
import type { Environment } from "./miniapp";
import type { Delivery, DeliveryStatus } from "./miniapp-console";

export type EndpointStatus = "active" | "disabled" | "auto_disabled";

/**
 * What an endpoint may filter on — the module's subscribableEvents
 * (endpoints.go). The module has no route that lists them, so they are named
 * here; a type the module does not know is refused 400 at `event_types/<i>`.
 * webhook.test is not one: the console's test goes to the endpoint it names,
 * whatever its filter.
 */
export const WEBHOOK_EVENT_TYPES = [
  "payment_intent.succeeded",
  "payment_intent.canceled",
  "payment_intent.failed",
  "payment_intent.requires_capture",
  "payment_intent.claimed",
  "payment_intent.expired",
  "refund.succeeded",
  "refund.failed",
  "app.status_changed",
  "consent.revoked",
  "settlement.paid",
] as const;

/** Every type the delivery log may be filtered by: the subscribable ones and the test. */
export const DELIVERY_EVENT_TYPES = [...WEBHOOK_EVENT_TYPES, "webhook.test"] as const;

/** At most this many endpoints per app and environment, endpoint №1 included (maxEndpoints). */
export const MAX_ENDPOINTS = 5;
export const MAX_ENDPOINT_DESCRIPTION = 200;

export interface WebhookEndpoint {
  id: string;
  object: "webhook_endpoint";
  environment: Environment;
  livemode: boolean;
  url: string;
  description: string;
  /** Empty = every event. */
  event_types: string[];
  status: EndpointStatus;
  disabled_reason: string | null;
  legacy: boolean;
  /** Until when the secret the last rotation replaced still signs beside the new one. */
  previous_secret_until: string | null;
  failing_since: string | null;
  last_success_at: string | null;
  /** On the list only: the last 24 hours' deliveries that arrived, and that are still owed or were given up. */
  deliveries_24h?: { delivered: number; failing: number };
  created_at: string;
  updated_at: string;
}

/** Creating and rotating: the endpoint and its signing secret, shown once. */
export interface EndpointWithSecret {
  endpoint: WebhookEndpoint;
  webhook_secret: string;
  notice: string;
}

export interface NewEndpoint {
  url: string;
  environment: Environment;
  description?: string;
  event_types?: string[];
}

export interface EndpointPatch {
  url?: string;
  description?: string;
  event_types?: string[];
  /** `active` switches an auto-disabled endpoint back on with its health started afresh. */
  status?: "active" | "disabled";
}

/** One event's delivery to one endpoint (EndpointDelivery). */
export interface EndpointDelivery {
  endpoint_id: string;
  url: string;
  status: DeliveryStatus;
  attempts: number;
  next_attempt_at: string | null;
  last_status_code: number | null;
  last_error: string | null;
  last_attempt_at: string | null;
  delivered_at: string | null;
}

/** An event with its delivery to every endpoint (GET …/webhook/events/{id}). */
export type WebhookEvent = Delivery & { endpoint_id: string | null; deliveries: EndpointDelivery[] };

/** A test send: how this one attempt went (sendTest). */
export interface EndpointTestResult {
  event_id: string;
  endpoint_id: string;
  ok: boolean;
  status_code: number | null;
  error: string | null;
  duration_ms: number;
  delivery: Delivery;
}

/** A 24-hour success rate in whole percent, or null when nothing was attempted. */
export function successRate(stats: WebhookEndpoint["deliveries_24h"]): number | null {
  if (!stats) return null;
  const total = stats.delivered + stats.failing;
  return total === 0 ? null : Math.round((stats.delivered / total) * 100);
}

/** The line a receiver puts in its environment to verify signatures with the SDKs. */
export function webhookEnvLine(secret: string): string {
  return `GEREGE_WEBHOOK_SECRET=${secret}\n`;
}

const enc = encodeURIComponent;
const endpoints = (id: string) => `/miniapp/dev/apps/${enc(id)}/webhook-endpoints`;
const post = (body?: unknown): RequestInit => ({ method: "POST", ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const miniappEndpointsApi = {
  list: (appId: string, environment?: Environment) =>
    request<{ data: WebhookEndpoint[]; next_cursor: string | null }>(
      `${endpoints(appId)}${environment ? `?environment=${enc(environment)}` : ""}`,
    ),
  get: (appId: string, endpointId: string) => request<WebhookEndpoint>(`${endpoints(appId)}/${enc(endpointId)}`),
  /** 201 with the signing secret, once; 409 `too_many_endpoints` at five. */
  create: (appId: string, input: NewEndpoint) => request<EndpointWithSecret>(endpoints(appId), post(input)),
  update: (appId: string, endpointId: string, patch: EndpointPatch) =>
    request<WebhookEndpoint>(`${endpoints(appId)}/${enc(endpointId)}`, { method: "PATCH", body: JSON.stringify(patch) }),
  /** 204, with its delivery log. Endpoint №1's deletion removes the app's webhook_url, in both environments. */
  remove: (appId: string, endpointId: string) => request<void>(`${endpoints(appId)}/${enc(endpointId)}`, { method: "DELETE" }),
  /** A new secret; the old one keeps signing beside it for a day. */
  rotate: (appId: string, endpointId: string) =>
    request<EndpointWithSecret>(`${endpoints(appId)}/${enc(endpointId)}/rotate-secret`, post()),
  /** A signed webhook.test to this endpoint alone, while the request waits. Rate limited. */
  test: (appId: string, endpointId: string) => request<EndpointTestResult>(`${endpoints(appId)}/${enc(endpointId)}/test`, post()),
  /** An event's body and its delivery to each endpoint. */
  event: (appId: string, eventId: string) => request<WebhookEvent>(`/miniapp/dev/apps/${enc(appId)}/webhook/events/${enc(eventId)}`),
};
