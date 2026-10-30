/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The mini app platform (catalogue slug `miniapp`, a distribution's
// `mn.gerege.miniapp`): the developer console under /miniapp/dev, the
// operator's review queue under /miniapp/review, and a person's launcher under
// /miniapp/apps.
//
// The module lives in the distribution (geregeapp.mn's modules/miniapp); these
// are the shapes its handlers answer with — devView, publicView, ManifestCheck
// and the launch response. The screens import this file directly rather than
// through src/shell/api.ts, so a deployment that never opens a mini app never loads
// it.
//
// Two routes answer with a secret exactly once (credentials, webhook) and are
// their own calls for that reason; nothing here caches what they return.

import { request } from "../../../shared/api/client";

export type AppStatus = "draft" | "active" | "maintenance" | "disabled";
export type ReviewStatus = "draft" | "in_review" | "approved" | "rejected" | "suspended";
export type Environment = "test" | "live";
/**
 * What an app is (the module's 1.7.0): a mini app people open in the launcher,
 * or a merchant — a shop, a kiosk, a vending machine — that only takes
 * payments and has no entry URL, no manifest and no channels.
 */
export const APP_KINDS = ["miniapp", "merchant"] as const;
export type AppKind = (typeof APP_KINDS)[number];

/** What the registry accepts; the module's allScopes, allChannels, allCategories. */
export const SCOPES = ["profile.basic", "profile.email", "payments"] as const;
export const CHANNELS = ["ios", "android", "web"] as const;
export const CATEGORIES = ["travel", "shopping", "finance", "games", "services", "food", "transport", "utilities"] as const;
export const REVIEW_STATUSES: readonly ReviewStatus[] = ["in_review", "approved", "rejected", "suspended", "draft"];

/** Where an app publishes its manifest, and the OMAS name accepted as a fallback. */
export const MANIFEST_PATH = "/.well-known/gerege-miniapp.json";
export const OMAS_MANIFEST_PATH = "/.well-known/openpay-miniapp.json";

/** One problem, at a path the console can put a red line under (a field name, or a JSON pointer in a manifest). */
export interface Issue {
  path: string;
  message: string;
}

/** An app as its developer and the operator see it: everything but the secrets, and whether each exists. */
export interface DevApp {
  id: string;
  /** Only on the operator's routes: whose submission it is. */
  tenant_id?: string;
  slug: string;
  name: string;
  subtitle: string;
  icon_url: string;
  accent_color: string;
  category: string;
  entry_url: string;
  allowed_origins: string[];
  scopes: string[];
  channels: string[];
  /** null = every bridge method; a list once a manifest check narrowed it. */
  bridge_methods: string[] | null;
  external_urls: string[];
  manifest_url: string | null;
  manifest_checked_at: string | null;
  manifest_version: string | null;
  privacy_url: string | null;
  terms_url: string | null;
  support_url: string | null;
  developer_name: string;
  developer_email: string;
  /** Goes into the manifest's `verification`: proof the registrant controls the origin. */
  verification_token: string;
  status: AppStatus;
  review_status: ReviewStatus;
  review_note: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  live_client_id: string;
  test_client_id: string;
  has_live_secret: boolean;
  has_test_secret: boolean;
  webhook_url: string | null;
  has_webhook_secret: boolean;
  // The rest arrived with later module releases; an older module omits them.
  /** Until when the secret the last rotation replaced still signs. */
  previous_webhook_secret_until?: string | null;
  /** Whether a payout account is set, and its last four digits — never its id. */
  payouts_configured?: boolean;
  payout_account?: string | null;
  /** OMAS conformance, copied from the last passing manifest check. */
  requires_verified?: boolean;
  min_age?: number | null;
  /** The operator's ceiling on one payment, ₮; null = the ledger's own. */
  max_amount?: number | null;
  /** 1.7.0; an older module omits it, and every app it has is a mini app. */
  kind?: AppKind;
  /** Where a redirect checkout may send the person back to (bare host names). */
  return_hosts?: string[];
  /** The optimistic lock: a PATCH must name the version it was editing. */
  version: number;
  created_at: string;
  updated_at: string;
}

export interface RegisterInput {
  slug: string;
  name: string;
  /** Required for a mini app; a merchant has none. */
  entry_url?: string;
  category?: string;
  developer_name?: string;
  developer_email?: string;
  /** Absent is a mini app, as before 1.7.0. */
  kind?: AppKind;
  /** A merchant's icon (PNG 512×512, https); a mini app's defaults to its origin's /icon-512.png. */
  icon_url?: string;
}

/** An app's kind, reading an older module's silence as what it was: a mini app. */
export const kindOf = (app: Pick<DevApp, "kind">): AppKind => (app.kind === "merchant" ? "merchant" : "miniapp");

/** The fields a developer may PATCH (devFields). Absent leaves a field alone; null clears it. */
export interface AppPatch {
  name?: string;
  subtitle?: string;
  icon_url?: string;
  accent_color?: string;
  category?: string;
  entry_url?: string;
  allowed_origins?: string[];
  scopes?: string[];
  channels?: string[];
  external_urls?: string[];
  manifest_url?: string | null;
  privacy_url?: string | null;
  terms_url?: string | null;
  support_url?: string | null;
  developer_name?: string;
  developer_email?: string;
  status?: AppStatus;
}

export interface AuditEntry {
  id: string;
  app_id: string;
  action: string;
  actor_user_id: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
}

/** The answer to "check my manifest"; `manifest` is the document as fetched, null when nothing was. */
export interface ManifestCheck {
  ok: boolean;
  fetched_from?: string;
  errors: Issue[];
  manifest: unknown;
}

/** Issued once; only its hash is kept. */
export interface IssuedCredentials {
  client_id: string;
  client_secret: string;
  environment: Environment;
  notice: string;
}

export interface WebhookResult {
  webhook_url: string | null;
  /** Present only when a URL was set: the signing secret, shown once. */
  webhook_secret?: string;
  notice?: string;
}

/** An app as a person sees it. */
export interface PublicApp {
  slug: string;
  name: string;
  subtitle: string;
  icon_url: string;
  accent_color: string;
  category: string;
  developer_name: string;
  status: AppStatus;
  channels: string[];
  scopes: string[];
  /** The scopes that need the person's yes before the app opens; the rest come with opening it. */
  consent_scopes: string[];
  privacy_url: string | null;
  terms_url: string | null;
  support_url: string | null;
  /** The person's own unpublished app, shown to its developer only. */
  testing: boolean;
  connected: boolean;
  granted_scopes: string[];
}

export interface Launch {
  launch_code: string;
  /** The entry URL with `launch=<code>` (and `path`) attached. Lives a minute, works once. */
  url: string;
  expires_at: string;
  bridge_methods: string[] | null;
  testing: boolean;
}

const enc = encodeURIComponent;

export const miniappApi = {
  // ------------------------------------------------------- developer console
  listApps: () => request<{ apps: DevApp[] }>("/miniapp/dev/apps"),
  getApp: (id: string) => request<DevApp>(`/miniapp/dev/apps/${enc(id)}`),
  register: (input: RegisterInput) => request<DevApp>("/miniapp/dev/apps", { method: "POST", body: JSON.stringify(input) }),
  /** 409 `version_conflict` when somebody else saved first; its body carries the current `version`. */
  update: (id: string, version: number, patch: AppPatch) =>
    request<DevApp>(`/miniapp/dev/apps/${enc(id)}`, { method: "PATCH", body: JSON.stringify({ ...patch, version }) }),
  audit: (id: string) => request<{ entries: AuditEntry[] | null }>(`/miniapp/dev/apps/${enc(id)}/audit`),
  checkManifest: (id: string) => request<ManifestCheck>(`/miniapp/dev/apps/${enc(id)}/manifest/check`, { method: "POST" }),
  /** Schema only — no registry entry to cross-check with. The body is the manifest itself. */
  validateManifest: (manifest: unknown) =>
    request<{ ok: boolean; errors: Issue[] }>("/miniapp/dev/manifest/validate", { method: "POST", body: JSON.stringify(manifest) }),
  issueCredentials: (id: string, environment: Environment) =>
    request<IssuedCredentials>(`/miniapp/dev/apps/${enc(id)}/credentials`, { method: "POST", body: JSON.stringify({ environment }) }),
  /** A URL sets the webhook and issues a new signing secret; null removes both. */
  setWebhook: (id: string, url: string | null) =>
    request<WebhookResult>(`/miniapp/dev/apps/${enc(id)}/webhook`, { method: "POST", body: JSON.stringify({ url }) }),
  /** 400 `not_ready` with `details` naming every missing piece. */
  submit: (id: string) => request<DevApp>(`/miniapp/dev/apps/${enc(id)}/submit`, { method: "POST" }),

  // -------------------------------------------------------- operator review
  /** 403 outside the operator organisation (MINIAPP_OPERATOR_TENANT_ID). */
  reviewList: (status: ReviewStatus = "in_review") => request<{ apps: DevApp[] }>(`/miniapp/review/apps?review_status=${enc(status)}`),
  approve: (id: string, note: string) =>
    request<DevApp>(`/miniapp/review/apps/${enc(id)}/approve`, { method: "POST", body: JSON.stringify({ note }) }),
  /** A reason (1–500 characters) is required: it is what the developer fixes. */
  reject: (id: string, note: string) =>
    request<DevApp>(`/miniapp/review/apps/${enc(id)}/reject`, { method: "POST", body: JSON.stringify({ note }) }),
  /** A reason is required; every token the app holds is revoked with it. */
  suspend: (id: string, note: string) =>
    request<DevApp>(`/miniapp/review/apps/${enc(id)}/suspend`, { method: "POST", body: JSON.stringify({ note }) }),

  // ------------------------------------------------------------------ person
  personApps: (channel = "web") => request<{ apps: PublicApp[] }>(`/miniapp/apps?channel=${enc(channel)}`),
  personApp: (slug: string) => request<PublicApp>(`/miniapp/apps/${enc(slug)}`),
  consent: (slug: string, scopes: string[]) =>
    request<{ slug: string; granted_scopes: string[] }>(`/miniapp/apps/${enc(slug)}/consent`, {
      method: "POST",
      body: JSON.stringify({ scopes }),
    }),
  disconnect: (slug: string) => request<void>(`/miniapp/apps/${enc(slug)}/consent`, { method: "DELETE" }),
  /** 428 `consent_required` with `scopes` when the person has not agreed to everything the app asks for. */
  launch: (slug: string, channel = "web") =>
    request<Launch>(`/miniapp/apps/${enc(slug)}/launch`, { method: "POST", body: JSON.stringify({ channel }) }),
};
