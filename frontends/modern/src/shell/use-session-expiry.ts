/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { setUnauthorizedHandler } from "@/shared/api/request";
import { isEmbedHost } from "@/shared/miniapp-guest";
import { resetAccess } from "@/shell/access";
import { currentDeviceLine } from "@/shell/device-line";

/**
 * While `active` (the shell has a signed-in person), a 401 from any API call
 * means the session ended: send them to sign in, and bring them back to this
 * page afterwards. The same exits as the shell's own check on mount: a device
 * line keeps its own home, the embed line signs in again at /embed.
 */
export function useSessionExpiry(active: boolean): void {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    setUnauthorizedHandler(() => {
      if (currentDeviceLine()) return;
      resetAccess();
      if (isEmbedHost(window.location.host)) {
        router.replace("/embed");
        return;
      }
      const here = window.location.pathname + window.location.search;
      router.push(here === "/" ? "/login" : `/login?next=${encodeURIComponent(here)}`);
    });
    return () => setUnauthorizedHandler(null);
  }, [active, router]);
}
