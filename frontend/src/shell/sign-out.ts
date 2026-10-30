/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { resetAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { forgetTenants } from "@/shell/tenant-choices";

/**
 * Signs the workspace's person out: the session, the cached identity and the
 * remembered organisations, then the provider's own end-of-session page when a
 * linked install has one, else the home page `/` (layout.tsx says why `/`, and
 * why `replace`). The shell's menus and the phone's settings both call this.
 */
export async function signOut(replace: (href: string) => void) {
  let endSession = "";
  try {
    const res = await api.logout();
    endSession = res.end_session_url || "";
  } catch {}
  resetAccess();
  forgetTenants();
  if (endSession) window.location.assign(endSession);
  else replace("/");
}
