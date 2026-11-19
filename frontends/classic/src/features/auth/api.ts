/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { request } from "@/shared/api/request";

/** Exchanges an operator's single-use handover token for a session cookie. */
export async function redeemImpersonation(token: string): Promise<void> {
  await request("/auth/impersonation/redeem", { method: "POST", body: JSON.stringify({ token }) });
}

/** Sets a new password with an invitation or reset code. */
export async function redeemCode(email: string, code: string, password: string): Promise<void> {
  await request("/auth/credential/redeem-code", { method: "POST", body: JSON.stringify({ email, code, password }) });
}

/** Trades a miniapp host's launch payload for a session; `bind` says the account is not linked yet. */
export function exchangeEmbed(host: string, payload: string) {
  return request<{ status?: string; bind_url?: string } | undefined>("/auth/embed/exchange", {
    method: "POST",
    body: JSON.stringify({ host, payload }),
  });
}
