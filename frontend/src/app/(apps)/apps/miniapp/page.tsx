"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@gerege-systems/ui";
import { loadMe } from "@/shell/access";
import { miniappLandingPath } from "@/features/miniapp/miniapp-landing";

/**
 * `/apps/miniapp` — where the module's own address leads, which depends on
 * whose workspace it is.
 *
 * It used to be a redirect in next.config.ts to the person's launcher
 * (/account/miniapps), for everybody. That was right in a home and wrong in an
 * organisation: the developer console's overview is the organisation's answer,
 * and an administrator who typed the module's address was sent to a person's
 * screen in the middle of their console. next.config's redirects run before
 * anything knows who is asking, so the decision moved here, after /auth/me.
 */
export default function MiniappEntry() {
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    const query = typeof window === "undefined" ? "" : window.location.search;
    loadMe()
      .then((me) => alive && router.replace(miniappLandingPath(me.workspace_kind, query)))
      // No session: the shell is already sending the visitor to /login.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [router]);

  return (
    <div className="flex justify-center py-20">
      <Spinner decorative />
    </div>
  );
}
