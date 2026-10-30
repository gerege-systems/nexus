/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Opening a mini app. Core: the store installs them, the shell frames them.

import { ApiError, request } from "@/shared/api/request";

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
  { kind: "ok"; launch: MiniAppLaunch } | { kind: "consent"; consent: MiniAppConsent } | { kind: "error"; status: number; message: string };

/**
 * Asks the server to open an app. A 403 consent_required is caught as an answer
 * with a body to show (the consent), not a failure to throw.
 */
export async function launchMiniApp(slug: string, approve = false): Promise<LaunchResult> {
  try {
    return {
      kind: "ok",
      launch: await request<MiniAppLaunch>(`/miniapps/${encodeURIComponent(slug)}/launch`, {
        method: "POST",
        body: JSON.stringify({ approve }),
      }),
    };
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    const body = err.body as { error?: string; client_name?: string; scopes?: string[] } | undefined;
    if (err.status === 403 && body?.error === "consent_required") {
      return { kind: "consent", consent: { client_name: body.client_name ?? "", scopes: body.scopes ?? [] } };
    }
    return { kind: "error", status: err.status, message: body?.error || "Request failed" };
  }
}
