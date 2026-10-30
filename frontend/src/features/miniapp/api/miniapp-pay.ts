/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { apiBase } from "@/shared/api/base";

/**
 * The public face of a «pay with the app» link — what /pay/<token> and
 * /pay/t/<code> show on a computer.
 *
 * Served by a distribution's mini app module (`mn.gerege.miniapp`,
 * `GET /api/v1/miniapp/pay/{token}` and `/pay/t/{code}`), not by the core:
 * a deployment without that module answers 404, and the page then says the
 * link leads nowhere, which is true. It lives beside the module's other client
 * files rather than in src/shared/api/client.ts for that reason (npm run api:check).
 *
 * No session and no cookie: `credentials: "omit"`. The answer carries nothing
 * personal — no description, reference or payer — and the page has nothing to
 * prove about who is looking. Sending the cookie anyway would make a public
 * page's request depend on whether its reader happens to be signed in.
 */

export type PayMerchant = { name: string; icon_url: string };
export type PayTerminal = { code: string; label: string; location: string };

/** One payment as the public sees it (merchant-payments.md §5.4). */
export type PublicPayment = {
  object: "payment";
  merchant: PayMerchant;
  terminal: PayTerminal | null;
  amount: number;
  currency: string;
  status: string;
  claimed: boolean;
  expires_at: string;
  livemode: boolean;
};

/** A terminal (sticker, machine) and the payment waiting at it, if any. */
export type PublicTerminal = {
  object: "terminal";
  merchant: PayMerchant;
  terminal: PayTerminal;
  pending: PublicPayment | null;
};

/** A link that names nothing: unknown, disabled, or no such module here. */
export const PAY_NOT_FOUND = "not_found" as const;

/** A failure worth trying again: the network, or the server's own trouble. */
export class PayFetchError extends Error {
  constructor(readonly status: number) {
    super(`pay link request failed (${status || "network"})`);
  }
}

async function read<T>(path: string, signal?: AbortSignal): Promise<T | typeof PAY_NOT_FOUND> {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      credentials: "omit",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal,
    });
  } catch (err) {
    if ((err as { name?: string } | null)?.name === "AbortError") throw err;
    throw new PayFetchError(0);
  }
  if (res.status === 404) return PAY_NOT_FOUND;
  if (!res.ok) throw new PayFetchError(res.status);
  return (await res.json()) as T;
}

export const payApi = {
  payment: (token: string, signal?: AbortSignal) =>
    read<PublicPayment>(`/miniapp/pay/${encodeURIComponent(token)}`, signal),
  terminal: (code: string, signal?: AbortSignal) =>
    read<PublicTerminal>(`/miniapp/pay/t/${encodeURIComponent(code)}`, signal),
};
