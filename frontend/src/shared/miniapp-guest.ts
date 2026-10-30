/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Nexus as the guest: opened at embed.<domain> inside another platform. Two
// kinds of host are understood:
//
//   nexus    — anything speaking src/features/miniapp/protocol.ts: another Nexus
//              (/apps/ext) or a third party using its SDK. The launch token
//              and host origin arrive in the fragment (#nexus_launch, #nexus_host).
//   telegram — a Telegram Mini App. Telegram puts its signed initData in the
//              fragment (#tgWebAppData) and takes events through
//              TelegramWebviewProxy (apps) or postMessage to web.telegram.org
//              (web) — core.telegram.org/api/web-events. Spoken directly so
//              its script does not have to be loaded past our CSP.
//   teams    — a Microsoft Teams tab (native-apps/teams), opened at
//              ?host=<id>&kind=teams. Nothing is in the address: the token is
//              asked of Teams itself (single sign-on, @microsoft/teams-js),
//              each time one is needed — an Entra ID token lasts an hour.
//
// What is learned from the fragment is kept in sessionStorage for the tab: the
// fragment is read once, and a session that lapses later has to be renewed
// without it. docs/MINI_APPS.md.

import { MINIAPP_PROTOCOL, MINIAPP_VERSION } from "../features/miniapp/protocol";

export type GuestKind = "nexus" | "telegram" | "teams";

export interface GuestContext {
  kind: GuestKind;
  /** EMBED_HOSTS id the server verifies the payload against. */
  host: string;
  /** initData for Telegram, the launch token for a Nexus host; empty for Teams. */
  payload: string;
  /** The framing page's origin, for a nexus host. */
  hostOrigin?: string;
}

const KEY = "nexus.embed.guest";
const TELEGRAM_WEB = "https://web.telegram.org";

/** Reads the launch out of the address the host opened us at. */
export function readLaunch(location: Pick<Location, "search" | "hash">): GuestContext | null {
  const query = new URLSearchParams(location.search);
  const host = query.get("host") ?? "";
  if (host && query.get("kind") === "teams") return { kind: "teams", host, payload: "" };
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ""));
  const telegram = fragment.get("tgWebAppData");
  if (telegram) return { kind: "telegram", host: host || "telegram", payload: telegram };
  const token = fragment.get("nexus_launch");
  if (token && host) {
    let hostOrigin: string | undefined;
    try {
      hostOrigin = new URL(fragment.get("nexus_host") ?? "").origin;
    } catch {
      hostOrigin = undefined;
    }
    return { kind: "nexus", host, payload: token, hostOrigin };
  }
  return null;
}

export function saveGuest(context: GuestContext) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(context));
  } catch {
    /* storage blocked: the launch still works for this page */
  }
}

export function loadGuest(): GuestContext | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as GuestContext) : null;
  } catch {
    return null;
  }
}

/** True on the embed line: embed.<anything>, like the device lines' labels. */
export function isEmbedHost(host: string | null | undefined): boolean {
  return (host ?? "").trim().toLowerCase().split(".")[0] === "embed" && (host ?? "").includes(".");
}

type TelegramWindow = Window & {
  TelegramWebviewProxy?: { postEvent(eventType: string, eventData: string): void };
};

function telegramEvent(eventType: string, eventData: Record<string, unknown> = {}) {
  const w = window as TelegramWindow;
  if (w.TelegramWebviewProxy) {
    w.TelegramWebviewProxy.postEvent(eventType, JSON.stringify(eventData));
  } else if (window.parent !== window) {
    window.parent.postMessage(JSON.stringify({ eventType, eventData }), TELEGRAM_WEB);
  }
}

let counter = 0;

/** One request to a nexus host; resolves with its answer or rejects. */
function nexusInvoke(origin: string, method: string, params: Record<string, unknown> = {}): Promise<unknown> {
  if (window.parent === window) return Promise.reject(new Error("not framed"));
  const id = `g${++counter}_${Math.random().toString(36).slice(2, 10)}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(new Error(`the host did not answer ${method}`)), 20000);
    function done(error: Error | null, value?: unknown) {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      if (error) reject(error);
      else resolve(value);
    }
    function onMessage(event: MessageEvent) {
      const data = event.data as Record<string, unknown> | null;
      if (event.source !== window.parent || event.origin !== origin) return;
      if (!data || data.nexus !== MINIAPP_PROTOCOL || data.v !== MINIAPP_VERSION || data.id !== id) return;
      done(data.ok ? null : new Error(String(data.value)), data.value);
    }
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ nexus: MINIAPP_PROTOCOL, v: MINIAPP_VERSION, id, method, params }, origin);
  });
}

/** Tells the host we are drawn, so it can drop its own loading state. */
export function notifyReady(context: GuestContext) {
  if (context.kind === "telegram") {
    telegramEvent("web_app_ready");
    telegramEvent("web_app_expand");
  } else if (context.hostOrigin) {
    void nexusInvoke(context.hostOrigin, "ready").catch(() => {});
  }
}

/**
 * A payload to sign in with again. Telegram's initData lasts the session; a
 * Nexus launch token lasts minutes, so a nexus host is asked for a fresh one.
 */
export async function freshPayload(context: GuestContext): Promise<string> {
  if (context.kind === "teams") return teamsToken();
  if (context.kind === "nexus" && context.hostOrigin) {
    const value = (await nexusInvoke(context.hostOrigin, "getLaunchToken").catch(() => null)) as { token?: string } | null;
    if (value?.token) return value.token;
  }
  return context.payload;
}

/** Teams' single sign-on token for this tab; loaded only inside Teams. */
async function teamsToken(): Promise<string> {
  const { app, authentication } = await import("@microsoft/teams-js");
  await app.initialize();
  return authentication.getAuthToken();
}

/** Opens a link outside the frame, through the host where it can. */
export function openExternal(context: GuestContext, url: string) {
  if (context.kind === "telegram") telegramEvent("web_app_open_link", { url });
  else if (context.hostOrigin) void nexusInvoke(context.hostOrigin, "openLink", { url }).catch(() => window.open(url, "_blank", "noopener,noreferrer"));
}

/** Hands the screen back to the host. */
export function closeGuest(context: GuestContext) {
  if (context.kind === "telegram") telegramEvent("web_app_close");
  else if (context.hostOrigin) void nexusInvoke(context.hostOrigin, "close").catch(() => {});
}
