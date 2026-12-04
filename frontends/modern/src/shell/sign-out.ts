/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { resetAccess } from "@/shell/access";
import { forgetAdopted } from "@/shared/adopted-mark";
import { runningInstalled } from "@/shared/pwa";
import { api } from "@/shell/api";
import { Unauthorized } from "@/shared/api/request";
import { forgetTenants } from "@/shell/tenant-choices";
import { getShell, invokeShell, SHELL_METHODS } from "@/shell/shell";

/**
 * Signs the workspace's person out: the session, the cached identity, the
 * remembered organisations and the adopted signature image
 * (src/shared/adopted-mark.ts), then the provider's own end-of-session page when a
 * linked install has one, else the home page `/` (layout.tsx says why `/`, and
 * why `replace`). Inside an app it hands back to the app's own sign-in
 * (`auth.reLogin`, docs/SHELL_CONTRACT.md). The shell's menus and the phone's settings both call this.
 *
 * Nothing is forgotten and nobody is sent anywhere until the server says the session
 * ended (a 401 says so too): one retry, then `onFail` and the person stays where they
 * are, still signed in, rather than walk away from a session that is still alive.
 * Returns whether the session ended.
 */
export async function signOut(replace: (href: string) => void, onFail?: () => void): Promise<boolean> {
  const ended = await endServerSession();
  if (!ended) {
    onFail?.();
    return false;
  }
  const endSession = ended.end_session_url || "";
  resetAccess();
  forgetTenants();
  // The signature image adopted for signing does not stay behind for the next person at this desk.
  forgetAdopted();
  // In an app (desktop, phone) signing in is the app's own screen: hand back to
  // it rather than show the public landing inside the app's window.
  // An app that does not own sign-in says no: the landing, as in a browser.
  if (getShell() && (await invokeShell(SHELL_METHODS.AUTH_RE_LOGIN)).ok) return true;
  if (endSession) window.location.assign(endSession);
  // Installed from the browser (src/shared/pwa) it is an app too: its sign-in, never the landing.
  else replace(runningInstalled() ? "/login" : "/");
  return true;
}

/** POST /auth/logout, tried twice. The answer when the session ended (401: it already had), null when that is not known. */
export async function endServerSession(tries = 2): Promise<{ end_session_url?: string } | null> {
  for (let i = 0; i < tries; i++) {
    try {
      return await api.logout();
    } catch (e) {
      if (e instanceof Unauthorized) return {};
    }
  }
  return null;
}
