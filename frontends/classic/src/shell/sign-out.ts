/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { resetAccess } from "@/shell/access";
import { forgetAdopted } from "@/shared/adopted-mark";
import { runningInstalled } from "@/shared/pwa";
import { api } from "@/shell/api";
import { forgetTenants } from "@/shell/tenant-choices";
import { getShell, invokeShell, SHELL_METHODS } from "@/shell/shell";

/**
 * Signs the workspace's person out: the session, the cached identity, the
 * remembered organisations and the adopted signature image
 * (src/shared/adopted-mark.ts), then the provider's own end-of-session page when a
 * linked install has one, else the home page `/` (layout.tsx says why `/`, and
 * why `replace`). Inside an app it hands back to the app's own sign-in
 * (`auth.reLogin`, docs/SHELL_CONTRACT.md). The shell's menus and the phone's settings both call this.
 */
export async function signOut(replace: (href: string) => void) {
  let endSession = "";
  try {
    const res = await api.logout();
    endSession = res.end_session_url || "";
  } catch {}
  resetAccess();
  forgetTenants();
  // The signature image adopted for signing does not stay behind for the next person at this desk.
  forgetAdopted();
  // In an app (desktop, phone) signing in is the app's own screen: hand back to
  // it rather than show the public landing inside the app's window.
  // An app that does not own sign-in says no: the landing, as in a browser.
  if (getShell() && (await invokeShell(SHELL_METHODS.AUTH_RE_LOGIN)).ok) return;
  if (endSession) window.location.assign(endSession);
  // Installed from the browser (src/shared/pwa) it is an app too: its sign-in, never the landing.
  else replace(runningInstalled() ? "/login" : "/");
}
