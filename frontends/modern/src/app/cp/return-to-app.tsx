"use client";

import { useEffect } from "react";

/**
 * Back to the console app that sent the operator here to sign in
 * (portals/admin/console/operator-sign-in.tsx): `/cp?next=<address>`. Mounted inside
 * the console's frame, so only once somebody is signed in. Only a console
 * app's own host is a place to go back to — any other `next` is ignored, or
 * this would be an open redirect with the console's name on it.
 */
export function ReturnToApp({ hosts }: { hosts: string[] }) {
  useEffect(() => {
    const target = returnAddress(new URLSearchParams(window.location.search).get("next"), hosts);
    if (target) window.location.replace(target);
  }, [hosts]);
  return null;
}

/** `next` when it is an http(s) address on one of `hosts` (ports aside), else "". */
export function returnAddress(next: string | null, hosts: string[]): string {
  if (!next) return "";
  try {
    const url = new URL(next);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return hosts.includes(url.hostname.toLowerCase()) ? url.href : "";
  } catch {
    return "";
  }
}
