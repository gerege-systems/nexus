"use client";

/**
 * Which dashboard a person works in: «Classic» (the workspace shell's) or «Focus» (the board,
 * /board, features/board). The deployment's default is the console's platform.dashboard
 * (/me's `dashboard`); a person may choose otherwise in the account menu, kept in this browser
 * like the theme.
 */

import { useSyncExternalStore } from "react";

export type Dashboard = "classic" | "focus";

const KEY = "gerege_dashboard";
const EVENT = "gerege-dashboard";

/** The deployment's default as /me says it ("focus", or the older "board"); anything else is classic. */
export function deploymentDashboard(value: string | undefined): Dashboard {
  return value === "focus" || value === "board" ? "focus" : "classic";
}

function stored(): Dashboard | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(KEY);
  return v === "classic" || v === "focus" ? v : null;
}

/** Records the person's choice and tells every screen of this tab. */
export function chooseDashboard(choice: Dashboard) {
  window.localStorage.setItem(KEY, choice);
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(change: () => void) {
  window.addEventListener(EVENT, change);
  window.addEventListener("storage", change);
  return () => {
    window.removeEventListener(EVENT, change);
    window.removeEventListener("storage", change);
  };
}

/** The dashboard in effect: the person's choice, else the deployment's default. */
export function useDashboard(deploymentDefault: string | undefined): Dashboard {
  const choice = useSyncExternalStore(subscribe, stored, () => null);
  return choice ?? deploymentDashboard(deploymentDefault);
}
