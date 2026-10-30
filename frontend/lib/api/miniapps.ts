/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Opening a mini app. Core: the store installs them, the shell frames them.

import { apiBase } from "../../src/shared/api/client";

export interface MiniAppLaunch {
  app_id: string;
  name: string;
  launch_url: string;
  origin: string;
  /** Absent for an app with no OAuth2 client — it opens without an identity. */
  token?: string;
}

export interface MiniAppConsent {
  client_name: string;
  scopes: string[];
}

export type LaunchResult =
  | { kind: "ok"; launch: MiniAppLaunch }
  | { kind: "consent"; consent: MiniAppConsent }
  | { kind: "error"; status: number; message: string };

/**
 * Asks the server to open an app. Not `request()`: a 403 here is an answer
 * with a body to show (the consent), not a failure to throw.
 */
export async function launchMiniApp(slug: string, approve = false): Promise<LaunchResult> {
  const res = await fetch(`${apiBase()}/miniapps/${encodeURIComponent(slug)}/launch`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ approve }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok) return { kind: "ok", launch: body as MiniAppLaunch };
  if (res.status === 403 && body?.error === "consent_required") {
    return { kind: "consent", consent: { client_name: body.client_name, scopes: body.scopes ?? [] } };
  }
  return { kind: "error", status: res.status, message: body?.error || "Request failed" };
}
