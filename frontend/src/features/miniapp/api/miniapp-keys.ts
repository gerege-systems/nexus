/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An app's API keys (the module's 1.8.0, modules/miniapp/apikeys*.go in
// geregeapp.mn; docs/developer-platform.md §3.2–3.4, §5.1): many named keys per
// app and environment, each with its own scopes, IP allowlist and expiry, rolled
// with an overlap and revoked with a reason.
//
// Two answers carry a secret — creating and rolling — and they are their own
// calls for the reason src/features/miniapp/api/miniapp.ts gives: nothing here caches what they
// return, and the screen drops it when its sheet closes. A key the server lists
// never carries one; `secret_hint` is its last four characters, so a developer
// can tell which secret a server holds without the secret.
//
// A deployment on an older module answers every route 404 (the key tab then
// falls back to the app's one pair, CredentialsTab). Live keys answer 503
// `fresh_sign_in_unavailable` until the module can ask for a fresh sign-in;
// `/key-scopes` says so up front (`live_keys_available`), and the same for an
// IP allowlist (`ip_allowlist_available`).

import { request } from "../../../shared/api/client";
import type { Environment } from "./miniapp";
import { queryString } from "./miniapp-console";

export type KeyStatus = "active" | "expired" | "revoked";

/** Who made a key: an organisation member, named from its directory (empty when it could not be read). */
export interface KeyActor {
  user_id: string;
  name: string;
}

/** A key as the console sees it (keyView): everything but the secret and its hash. */
export interface ApiKey {
  id: string;
  object: "api_key";
  name: string;
  environment: Environment;
  client_id: string;
  /** The secret's last four characters; null on a default key minted before 1.8.0. */
  secret_hint: string | null;
  scopes: string[];
  allowed_ips: string[];
  /** The app's original pair (mapp_…), carried over as a key with every scope. */
  legacy: boolean;
  status: KeyStatus;
  created_by: KeyActor | null;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  last_used_ip: string | null;
  revoked_at: string | null;
  revoke_reason: string | null;
  rolled_from: string | null;
  /** Set once the key was rolled: it works until `expires_at`, then the new one alone. */
  rolled_to: string | null;
}

/** The one answer that carries the secret (keyWithSecret). */
export interface IssuedKey extends ApiKey {
  client_secret: string;
  notice: string;
  /** On a roll: the key it replaces, now ending at its `expires_at`. */
  previous_key?: ApiKey;
}

export type Localised = Partial<Record<"mn" | "en", string>>;

/** One scope as /dev/key-scopes describes it. */
export interface KeyScopeInfo {
  scope: string;
  /** Never given to a test key: the registry it writes is one for both environments. */
  live_only: boolean;
  label: Localised;
  description: Localised;
}

/** A preset: the scopes a live key and a test key of that kind would hold. */
export interface KeyPreset {
  id: string;
  label: Localised;
  scopes: string[];
  test_scopes: string[];
}

export interface KeyCatalogue {
  scopes: KeyScopeInfo[];
  presets: KeyPreset[];
  limits: {
    keys_per_environment: number;
    allowed_ips: number;
    name_length: number;
    default_overlap_seconds: number;
    max_overlap_seconds: number;
  };
  /** False until the module can ask for a fresh sign-in: live keys are then 503 here. */
  live_keys_available: boolean;
  /** False when the deployment cannot tell a caller's address: an allowlist is then 503. */
  ip_allowlist_available: boolean;
}

export interface KeyListQuery {
  environment?: Environment;
  include_revoked?: boolean;
  cursor?: string;
  limit?: number;
}

/** POST /dev/apps/{id}/keys: `scopes` or `preset`, never both. */
export interface NewKey {
  name: string;
  environment: Environment;
  scopes?: string[];
  preset?: string;
  allowed_ips?: string[];
  /** RFC 3339; one hour to three years from now. */
  expires_at?: string;
}

/** PATCH: a name or an allowlist. Scopes never change on a key (400 `scopes_immutable`). */
export interface KeyPatch {
  name?: string;
  allowed_ips?: string[];
}

/** `/dev/key-scopes` labels are mn and en; anything else reads the English. */
export function localised(text: Localised | undefined, locale: string): string {
  if (!text) return "";
  return (locale === "mn" ? text.mn : text.en) || text.en || text.mn || "";
}

/** The scopes a preset gives a key of `environment` — a test key never holds a live-only one. */
export function presetScopes(preset: KeyPreset, environment: Environment): string[] {
  return environment === "live" ? preset.scopes : preset.test_scopes;
}

/**
 * The lines a developer pastes into their server's environment. The names are
 * the SDKs' (`@gerege/miniapp-node`, sdk/go read GEREGE_CLIENT_ID and
 * GEREGE_CLIENT_SECRET); a file of them is what "download" saves.
 */
export function envFile(clientId: string, secret: string): string {
  return `GEREGE_CLIENT_ID=${clientId}\nGEREGE_CLIENT_SECRET=${secret}\n`;
}

/** A request that proves the key works, with the secret left as a variable rather than typed into a shell history. */
export function curlExample(apiOrigin: string, clientId: string): string {
  return `curl -u "${clientId}:$GEREGE_CLIENT_SECRET" \\\n  "${apiOrigin}/api/v1/miniapp/payment-intents?limit=1"`;
}

const enc = encodeURIComponent;
const keys = (id: string) => `/miniapp/dev/apps/${enc(id)}/keys`;
const post = (body?: unknown): RequestInit => ({ method: "POST", ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const miniappKeysApi = {
  catalogue: () => request<KeyCatalogue>("/miniapp/dev/key-scopes"),
  list: (appId: string, q: KeyListQuery = {}) =>
    request<{ data: ApiKey[]; next_cursor: string | null }>(
      `${keys(appId)}${queryString({ environment: q.environment, include_revoked: q.include_revoked ? 1 : undefined, cursor: q.cursor, limit: q.limit })}`,
    ),
  get: (appId: string, keyId: string) => request<ApiKey>(`${keys(appId)}/${enc(keyId)}`),
  /** 201 with the secret, once. A live key may first ask for a fresh sign-in (request() handles it). */
  create: (appId: string, input: NewKey) => request<IssuedKey>(keys(appId), post(input)),
  update: (appId: string, keyId: string, patch: KeyPatch) =>
    request<ApiKey>(`${keys(appId)}/${enc(keyId)}`, { method: "PATCH", body: JSON.stringify(patch) }),
  /** A new key with the same name, scopes and allowlist; the old one works for `overlap_seconds` more. */
  roll: (appId: string, keyId: string, overlapSeconds: number) =>
    request<IssuedKey>(`${keys(appId)}/${enc(keyId)}/roll`, post({ overlap_seconds: overlapSeconds })),
  /** At once, and never behind a fresh sign-in: stopping a leaked key must be the easiest thing on the page. */
  revoke: (appId: string, keyId: string, reason: string) =>
    request<ApiKey>(`${keys(appId)}/${enc(keyId)}/revoke`, post({ reason })),
};
