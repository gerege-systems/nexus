/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Opening a mini app. Core: the store installs them, the shell frames them.

import { ApiError, request } from "@/shared/api/request";
import { ownSite } from "@/shared/miniapp-protocol";

export interface MiniAppLaunch {
  app_id: string;
  name: string;
  launch_url: string;
  origin: string;
  /** Absent for an app with no OAuth2 client — it opens without an identity. */
  token?: string;
  /**
   * The deployment's apps.isolation. Under "warn" a launch URL on this
   * deployment's own site still opens (the server reports it); anything else
   * is "enforce".
   */
  isolation?: "warn" | "enforce";
}

export interface MiniAppConsent {
  client_name: string;
  scopes: string[];
}

export type LaunchResult =
  { kind: "ok"; launch: MiniAppLaunch } | { kind: "consent"; consent: MiniAppConsent } | { kind: "error"; status: number; message: string };

/**
 * Asks the server to open an app. A 403 consent_required is caught as an answer
 * with a body to show (the consent), not a failure to throw. Under enforce a
 * launch URL on this deployment's own site is an error whatever the server
 * said: the frame would let it lift its sandbox (ownSite).
 */
export async function launchMiniApp(slug: string, approve = false): Promise<LaunchResult> {
  try {
    const launch = await request<MiniAppLaunch>(`/miniapps/${encodeURIComponent(slug)}/launch`, {
      method: "POST",
      body: JSON.stringify({ approve }),
    });
    if (launch.isolation !== "warn" && ownSite(launch.launch_url, location.hostname)) {
      return { kind: "error", status: 403, message: "own site" };
    }
    return { kind: "ok", launch };
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    const body = err.body as { error?: string; client_name?: string; scopes?: string[] } | undefined;
    if (err.status === 403 && body?.error === "consent_required") {
      return { kind: "consent", consent: { client_name: body.client_name ?? "", scopes: body.scopes ?? [] } };
    }
    return { kind: "error", status: err.status, message: err.message };
  }
}
