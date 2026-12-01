/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The mini-app wire: what a framed app and the page framing it say to each
// other over postMessage. One protocol, both directions — Nexus speaks it as a
// host (/apps/ext) and as a guest (the embed line, src/shared/miniapp-guest.ts) —
// so one Nexus can frame another. docs/MINI_APPS.md is the reference; the SDK
// a third party loads is public/miniapp-sdk.js.
//
// Every message carries `nexus: "miniapp"` so it cannot be confused with the
// other postMessage traffic a page receives (extensions, analytics, devtools).

export const MINIAPP_PROTOCOL = "miniapp";
export const MINIAPP_VERSION = 1;

/** Methods a guest may ask of its host in v1. Anything else is refused. */
export const MINIAPP_METHODS = ["ready", "close", "setTitle", "openLink", "getLaunchToken", "theme"] as const;
export type MiniAppMethod = (typeof MINIAPP_METHODS)[number];

/** Events a host pushes to its guest. */
export const MINIAPP_EVENTS = ["theme-changed"] as const;

export interface MiniAppRequest {
  id: string;
  method: MiniAppMethod;
  params: Record<string, unknown>;
}

const ID = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Reads a request out of a message event, or null.
 *
 * The three checks are the shell contract's §8 for frames: the message must
 * come from the very window we framed (source), that window must still be on
 * the origin we framed (origin — a frame can navigate away), and the envelope
 * must have the one shape we answer. Everything else is dropped unanswered.
 */
export function parseRequest(
  event: Pick<MessageEvent, "data" | "origin" | "source">,
  expectedSource: unknown,
  expectedOrigin: string,
): MiniAppRequest | null {
  if (!expectedSource || event.source !== expectedSource || event.origin !== expectedOrigin) return null;
  const data = event.data as Record<string, unknown> | null;
  if (!data || typeof data !== "object" || data.nexus !== MINIAPP_PROTOCOL || data.v !== MINIAPP_VERSION) return null;
  if (typeof data.id !== "string" || !ID.test(data.id)) return null;
  if (typeof data.method !== "string" || !(MINIAPP_METHODS as readonly string[]).includes(data.method)) return null;
  const params = data.params ?? {};
  if (typeof params !== "object" || Array.isArray(params)) return null;
  return { id: data.id, method: data.method as MiniAppMethod, params: params as Record<string, unknown> };
}

export function reply(id: string, ok: boolean, value: unknown) {
  return { nexus: MINIAPP_PROTOCOL, v: MINIAPP_VERSION, id, ok, value };
}

export function eventMessage(event: (typeof MINIAPP_EVENTS)[number], payload: unknown) {
  return { nexus: MINIAPP_PROTOCOL, v: MINIAPP_VERSION, event, payload };
}

/** Only links a system browser should open: http(s), mailto, tel. */
export function safeExternalLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Whether a launch URL is on this deployment's own site, as far as a browser
 * can tell without the public suffix list: the same host, a host above or
 * below it, or a sibling under the same parent (loyalty.example.mn beside
 * nexus.example.mn). Framed with allow-scripts and allow-same-origin, such a
 * page could lift its own sandbox, so it is never framed. The server refuses
 * the same by the list itself (catalog.ValidateEmbedOrigin); an unreadable URL
 * counts as ours.
 */
export function ownSite(launchURL: string, hostname: string): boolean {
  let host = "";
  try {
    host = new URL(launchURL).hostname.toLowerCase();
  } catch {
    return true;
  }
  const here = hostname.toLowerCase();
  if (host === here || host.endsWith("." + here) || here.endsWith("." + host)) return true;
  if (/^[\d.]+$/.test(host) || host.startsWith("[")) return false;
  const parent = host.slice(host.indexOf(".") + 1);
  return parent.includes(".") && parent === here.slice(here.indexOf(".") + 1);
}

/**
 * The address the frame loads: the app's launch URL with the launch token and
 * this host's origin in the fragment. A fragment is never sent to a server, so
 * the token reaches the app's own script and nobody's access log; the host
 * origin is what the SDK addresses its postMessages to and accepts replies
 * from.
 */
export function frameURL(launchURL: string, hostOrigin: string, token?: string): string {
  const url = new URL(launchURL);
  const fragment = new URLSearchParams();
  if (token) fragment.set("nexus_launch", token);
  fragment.set("nexus_host", hostOrigin);
  url.hash = fragment.toString();
  return url.href;
}
