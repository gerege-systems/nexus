/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// What each role may do, mirroring the capability table the server enforces
// (backend/internal/console/operator/operator.go). A copy, and it has to be: the
// server is the authority and answers 403 whatever this says. The copy exists so
// an operator is not shown what will refuse them — what a role may not do is not
// drawn at all (docs/FRONTEND_MODERN.md). tests/cp/capability-drift.test.ts holds
// the two together.

import { useConsole } from "@/portals/admin/console/console";

const CAPABILITIES: Record<string, string[]> = {
  superadmin: [
    "tenant.read",
    "audit.read",
    "operator.read",
    "operator.write",
    "tenant.create",
    "tenant.suspend",
    "tenant.delete",
    "quota.write",
    "support.act",
    "user.impersonate",
    "settings.write",
    "flags.write",
    "announce",
    "deploy.trigger",
  ],
  operator: [
    "tenant.read",
    "audit.read",
    "operator.read",
    "tenant.create",
    "tenant.suspend",
    "quota.write",
    "support.act",
    "settings.write",
    "flags.write",
    "announce",
  ],
  support: ["tenant.read", "audit.read", "support.act", "user.impersonate"],
  auditor: ["tenant.read", "audit.read", "operator.read"],
};

export function allowed(role: string, capability: string): boolean {
  return (CAPABILITIES[role] ?? []).includes(capability);
}

/** `may("tenant.suspend")` for the signed-in operator. */
export function useMay(): (capability: string) => boolean {
  const { operator } = useConsole();
  return (capability) => allowed(operator.role, capability);
}
