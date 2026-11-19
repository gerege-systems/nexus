/**
 * Web Push in this browser: the bell's notifications shown by the browser while no tab is open
 * (backend internal/workspace/pushtokens/webpush.go, public/sw.js). The deployment turns it on with its
 * VAPID key; the person turns it on here, which asks the browser's permission.
 */

import { request } from "@/shared/api/request";

export type WebPushState = "unsupported" | "unavailable" | "blocked" | "off" | "on";

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const base64url = (s: string) => {
  const raw = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js");
}

/** Where this browser stands: not able, the deployment has none, the person refused, off, on. */
export async function webPushState(): Promise<WebPushState> {
  if (!supported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  try {
    await request<{ key: string }>("/web-push/key");
  } catch {
    return "unavailable";
  }
  const sub = await (await registration()).pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** Asks the browser, subscribes with the deployment's key and hands the subscription to the server. */
export async function enableWebPush(): Promise<WebPushState> {
  if (!supported()) return "unsupported";
  if ((await Notification.requestPermission()) !== "granted") return "blocked";
  const { key } = await request<{ key: string }>("/web-push/key");
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64url(key) }));
  await request("/web-push", { method: "POST", body: JSON.stringify(sub.toJSON()) });
  return "on";
}

/** Forgets this browser on the server, then in the browser. */
export async function disableWebPush(): Promise<WebPushState> {
  if (!supported()) return "unsupported";
  const sub = await (await registration()).pushManager.getSubscription();
  if (sub) {
    await request("/web-push", { method: "DELETE", body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
    await sub.unsubscribe();
  }
  return "off";
}
