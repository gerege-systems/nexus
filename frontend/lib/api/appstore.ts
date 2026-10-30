/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * Distributed under the Apache 2.0 License.
 */

// App Publishing — io.gerege.nexus.appstore_registry, which lives in
// appstore-gerege-nexus: the publisher studio (/publisher), the review queue
// (/store-review) and the registry's operator endpoints (/appstore/registry).
// Its screens are in this tree under /apps/appstore/*, like sso_clients'.

import { request } from "../../src/shared/api/client";
import type { StoreApp, StoreVersion } from "./store";

/** An organisation's publishing identity. One per tenant. */
export interface Publisher {
  id: string;
  slug: string;
  name: string;
  contact_email: string;
  verified: boolean;
  verified_at?: string;
  created_at: string;
}

/** What a publisher writes about one of its apps. */
export interface PublisherAppDraft {
  id: string;
  slug: string;
  type: "module" | "external";
  name: string;
  description: string;
  icon_url: string;
  category: string;
  visibility: "public" | "private";
}

/** A version waiting in the queue, with the app it belongs to. */
export interface QueuedVersion extends StoreVersion {
  app?: StoreApp & { publisher_name?: string };
  manifest?: StoreVersion["manifest"] & Record<string, unknown>;
}

export interface ReviewEvent {
  actor: string;
  action: string;
  note: string;
  created_at: string;
}

/** The public catalogue's view of an app (/registry/apps). */
export interface RegistryApp {
  id: string;
  slug: string;
  name: string;
  category: string;
  publisher: string;
  latest_version: string;
  updated_at: string;
}

/** A deployment the registry recognises, and the private apps it is offered. */
export interface RegistryPlatform {
  id: string;
  name: string;
  origin?: string;
  note?: string;
  disabled_at?: string;
  last_seen_at?: string;
  created_at: string;
  granted_apps?: string[];
}

export const appstoreApi = {
  getPublisherProfile: () => request<Publisher>("/publisher/"),
  savePublisherProfile: (data: { slug: string; name: string; contact_email: string }) =>
    request<Publisher>("/publisher/", { method: "PUT", body: JSON.stringify(data) }),
  getPublisherApps: () => request<StoreApp[]>("/publisher/apps"),
  savePublisherApp: (draft: PublisherAppDraft) =>
    request<StoreApp>("/publisher/apps", { method: "POST", body: JSON.stringify(draft) }),
  getPublisherVersions: (slug: string) => request<StoreVersion[]>(`/publisher/apps/${slug}/versions`),
  submitVersion: (slug: string, manifest: unknown, channel = "stable") =>
    request<StoreVersion>(`/publisher/apps/${slug}/versions`, {
      method: "POST",
      body: JSON.stringify({ channel, manifest }),
    }),

  getReviewQueue: () => request<QueuedVersion[]>("/store-review/queue"),
  getReviewHistory: (id: string) => request<ReviewEvent[]>(`/store-review/versions/${id}/history`),
  decideVersion: (id: string, action: "publish" | "reject" | "yank", note = "") =>
    request<{ status: string }>(`/store-review/versions/${id}`, {
      method: "POST",
      body: JSON.stringify({ action, note }),
    }),
  getReviewPublishers: () => request<Publisher[]>("/store-review/publishers"),
  verifyPublisher: (id: string, verified: boolean) =>
    request<{ verified: boolean }>(`/store-review/publishers/${id}/verify?verified=${verified}`, { method: "POST" }),

  getRegistryState: () => request<{ revision: number; key_id: string; public_key: string }>("/appstore/registry/state"),
  rebuildCatalogue: () => request<{ discarded: number }>("/appstore/registry/rebuild", { method: "POST" }),
  getRegistryApps: () => request<RegistryApp[]>("/registry/apps"),
  getRegistryPlatforms: () => request<RegistryPlatform[]>("/appstore/registry/platforms"),
  createRegistryPlatform: (data: { name: string; origin: string; note: string }) =>
    request<{ platform: RegistryPlatform; token: string }>("/appstore/registry/platforms", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  setRegistryPlatformEnabled: (id: string, enabled: boolean) =>
    request<unknown>(`/appstore/registry/platforms/${id}/access`, { method: "PUT", body: JSON.stringify({ enabled }) }),
  grantRegistryApp: (platformID: string, appID: string) =>
    request<unknown>(`/appstore/registry/platforms/${platformID}/apps/${encodeURIComponent(appID)}`, { method: "PUT" }),
  revokeRegistryApp: (platformID: string, appID: string) =>
    request<unknown>(`/appstore/registry/platforms/${platformID}/apps/${encodeURIComponent(appID)}`, { method: "DELETE" }),
};
