"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

import { resetAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { forgetTenants } from "@/shell/tenant-choices";

/**
 * A link may name the workspace it belongs to (`?ws=<organisation id>`): an
 * app's request in a person's «Ирсэн» points at an organisation's screen, and
 * the person is standing in their home. Opening it switches there first — the
 * server refuses anybody who is not a member, and then the screen says so as
 * it would anyway — and reloads the same address without `?ws=`.
 */
export function WorkspaceFromLink() {
  const ws = useSearchParams().get("ws");
  useEffect(() => {
    if (!ws) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("ws");
    const clean = url.pathname + url.search + url.hash;
    void (async () => {
      try {
        const me = await api.getMe();
        if (me.tenant_id !== ws) {
          await api.switchTenant(ws);
          resetAccess();
          forgetTenants();
          window.location.replace(clean);
          return;
        }
      } catch {
        // Not signed in, or not a member: the address stays where it is.
      }
      window.history.replaceState(null, "", clean);
    })();
  }, [ws]);
  return null;
}
