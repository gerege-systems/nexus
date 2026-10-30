import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { consoleAddress, monitorAPIBase } from "@/shell/control-plane-host.mjs";

/**
 * The server half of a console app on a host of its own (monitoring.*,
 * reports.*, backups.*): the gate, and where its browser finds the console.
 *
 * Gated by its host variable exactly as /cp is by CONTROL_PLANE_HOST: on any
 * other host, and when unset in production, it does not exist. It has no
 * session of its own — the operator signs in to the console's API on the
 * console's host (the cookie there is host-only, and that API answers nowhere
 * else) — so the API's address and "My account" are worked out here, from
 * CONTROL_PLANE_HOST. The console's host must list this one in ALLOWED_ORIGINS.
 */
export async function consoleAppAddresses(configuredHost: string | undefined, prefix: string): Promise<{ api: string; account: string }> {
  const configured = (configuredHost || "").trim().toLowerCase();
  const incoming = await headers();
  const host = incoming.get("host")?.toLowerCase() ?? "";

  if (configured) {
    if (stripPort(host) !== stripPort(configured)) notFound();
  } else if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const scheme = incoming.get("x-forwarded-proto") === "https" ? "https" : "http";
  const api = monitorAPIBase(`${scheme}://${host}${prefix}`, process.env.CONTROL_PLANE_HOST, process.env.NEXT_PUBLIC_CONTROL_PLANE_API_URL);
  const account = process.env.CONTROL_PLANE_HOST
    ? consoleAddress(`${scheme}://${host}/cp/profile`, process.env.CONTROL_PLANE_HOST).href
    : "/cp/profile";
  return { api, account };
}

function stripPort(host: string): string {
  const colon = host.lastIndexOf(":");
  return colon > -1 && !host.slice(colon).includes("]") ? host.slice(0, colon) : host;
}
