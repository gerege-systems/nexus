"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/shell/api";
import { withOrgId } from "@/shared/org-path";
import { organisationScreensVisible } from "@/shell/workspace-kind.mjs";

// What GET /auth/me answers (backend workspace/auth meResponse). tests/me-contract.test.tsx holds these
// names to the fixture the backend's own test pins, so a field renamed on one side fails on the other.
export interface Identity {
  id: string;
  is_admin: boolean;
  /** The organisation's root: its founder, who names its administrators. */
  is_root?: boolean;
  name?: string;
  email?: string;
  tenant_id?: string;
  tenant_name?: string;
  /** The workspace's address: an organisation's screens are /org/<slug>/… (src/shared/org-path.ts). */
  tenant_slug?: string;
  workspace_kind?: string;
  /** The workspace is a person's test organisation (POST /me/sandbox). */
  sandbox?: boolean;
  /** The rail offers the device lines' screens (console: platform.edge_views). */
  edge_views?: boolean;
  permissions?: string[];
  impersonated?: boolean;
  notices?: Array<{ kind: string; title: string; body: string }>;
}

/**
 * The caller's effective grant, as decided by the tenant's roles. One request
 * per page load: the promise is cached at module level so several screens (or
 * several components on one screen) share the same answer.
 *
 * This only decides what to render. Every endpoint re-checks the permission on
 * the server, so hiding a button is convenience, never the control itself.
 */
let identity: Promise<Identity> | null = null;

/**
 * Forget the cached answer. Sign-out and sign-in both navigate on the client —
 * the module is never re-evaluated — so without this the cache outlives the
 * session that filled it: the next person to sign in at the same desk was shown
 * the previous one's screens, and a caller who signed in after an expired
 * session kept the failure and saw nothing they were entitled to.
 */
export function resetAccess() {
  identity = null;
}

/**
 * The cached identity request, started if nobody has yet.
 *
 * Cache the request, but never the failure: a rejected promise left in place
 * answers every later caller with the error that belonged to one moment.
 * Clearing it on rejection lets the next caller ask again.
 *
 * The shell (src/shell/layout.tsx) reads through this too, so a page that
 * mounts `useAccess()` under the shell costs one `/me`, not two.
 */
export function loadMe(): Promise<Identity> {
  return (identity ??= api.getMe().catch((error) => {
    identity = null;
    throw error;
  }));
}

// `probe` false skips the request: a public page that already knows there is
// no session cookie need not ask, and a 401 in a visitor's console looks like
// a fault even when it is the right answer.
export function useAccess(probe = true) {
  const [me, setMe] = useState<Identity | null>(null);
  const [ready, setReady] = useState(!probe);

  useEffect(() => {
    if (!probe) return;
    let alive = true;
    const pending = loadMe();
    pending
      .then((value) => alive && setMe(value))
      // A failure here means the session is gone; Layout redirects to /login.
      .catch(() => undefined)
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [probe]);

  const granted = useMemo(() => new Set(me?.permissions || []), [me]);

  return {
    ready,
    // The identity itself, for a screen that greets the person or renders a
    // signed-in variant. null until loaded AND on every anonymous visit, so a
    // public page that branches on it renders its public form first — the
    // same markup the server rendered — and only re-renders once a session is
    // confirmed. That ordering is what keeps hydration honest.
    me,
    isAdmin: me?.is_admin === true,
    can: (code: string) => me?.is_admin === true || granted.has(code),
  };
}

/**
 * The session organisation's address for one of its screens: /org/settings/access → /org/<slug>/settings/access
 * (src/shared/org-path.ts). Outside an organisation, the address as it is.
 */
export function useOrgPath(): (path: string) => string {
  const { me } = useAccess();
  const id = organisationScreensVisible(me?.workspace_kind) ? me?.tenant_slug : undefined;
  return useCallback((path: string) => withOrgId(id, path), [id]);
}
