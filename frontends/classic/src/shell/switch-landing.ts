/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Where a workspace switch lands: always the new workspace's «Нүүр» (the user, 2026-11-22) — a person's in the
 * board's frame, an organisation's (under its id) in the shell.
 */

import { organisationScreensVisible } from "@/shell/workspace-kind.mjs";
import { withOrgId } from "@/shared/org-path";

/** The dashboard of a workspace of this kind: the organisation's (under its id), or the person's own (a home, no workspace, not known yet). */
export function dashboardFor(kind: string | undefined, id?: string): string {
  return organisationScreensVisible(kind) ? withOrgId(id, "/org/dashboard") : "/account/dashboard";
}
