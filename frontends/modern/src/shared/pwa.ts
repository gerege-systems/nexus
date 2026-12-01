"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Installing the platform as an app, from the browser.
 *
 * The pieces a browser asks for were already here — `app/manifest.ts` and
 * `public/sw.js` — but nothing registered the worker and nothing offered the
 * install, so «install» lived only in the browser's own menus. This is the
 * rest: the worker is registered once the page is up, and `useInstall()` tells
 * any screen whether it can offer «install» and does it.
 *
 * Three ways it can go, by browser:
 * - Chrome, Edge, Android: the browser fires `beforeinstallprompt`; it is kept,
 *   and `install()` shows the browser's own dialog with it.
 * - Safari on iPhone and iPad: there is no prompt to keep; the only way is
 *   Share → «Add to Home Screen», so the state is "ios" and the screen says so.
 * - Already installed (opened as an app), or a browser that offers neither:
 *   nothing to offer.
 *
 * The prompt can fire before React has mounted anything, so it is caught at
 * module scope, not in an effect.
 */

/** The event Chrome-family browsers fire when the page is installable (not in lib.dom). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallState = "ready" | "ios" | "installed" | "none";

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    // Kept for our own button rather than left to the browser's mini-bar.
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    changed();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    changed();
  });
}

/** Opened as an installed app (any platform), not in a browser tab. */
export function runningInstalled(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

/** Safari on an iPhone or iPad — including iPadOS, which reports itself as a Mac with touch. */
export function appleMobile(ua: string, touchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

/** What the install offer is, from what the browser has told us. Pure, for the test. */
export function installState(o: { installed: boolean; prompt: boolean; ios: boolean }): InstallState {
  if (o.installed) return "installed";
  if (o.prompt) return "ready";
  if (o.ios) return "ios";
  return "none";
}

function snapshot(): InstallState {
  return installState({
    installed: installed || runningInstalled(),
    prompt: deferred !== null,
    ios: appleMobile(navigator.userAgent, navigator.maxTouchPoints ?? 0),
  });
}

/**
 * Whether «install» can be offered here, and the act itself. `install()` resolves
 * true when the person accepted the browser's dialog; on iOS it does nothing (the
 * screen shows the Share → «Add to Home Screen» steps instead).
 */
export function useInstall(): { state: InstallState; install: () => Promise<boolean> } {
  const state = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    snapshot,
    () => "none" as InstallState,
  );
  const install = async () => {
    const e = deferred;
    if (!e) return false;
    deferred = null; // a prompt can be shown once
    changed();
    await e.prompt();
    return (await e.userChoice).outcome === "accepted";
  };
  return { state, install };
}

/**
 * Registers `public/sw.js` once the page has loaded — after it, so the worker's
 * own downloads never compete with the first screen. Production only: in
 * `next dev` a worker would sit in front of hot reloading.
 */
export function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const go = () => void navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (document.readyState === "complete") return go();
    window.addEventListener("load", go, { once: true });
    return () => window.removeEventListener("load", go);
  }, []);
}
