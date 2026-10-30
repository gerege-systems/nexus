/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { homeScreensVisible } from "@/shell/workspace-kind.mjs";

/** The person's launcher: what the module is in a home. */
export const PERSON_MINIAPPS = "/account/miniapps";
/** The developer console's overview: what the module is in an organisation. */
export const CONSOLE_MINIAPPS = "/apps/miniapp/apps";

/**
 * Where `/apps/miniapp` leads for a workspace of this kind.
 *
 * A home (or a session standing in no workspace) gets the person's launcher, as
 * every caller did while this was a redirect in next.config.ts; an organisation
 * gets its console. The query string rides along to the launcher only — it is
 * how a mini app is opened by slug (`?app=`) — because the console reads none
 * of it.
 */
export function miniappLandingPath(workspaceKind: string | undefined | null, search = ""): string {
  if (homeScreensVisible(workspaceKind)) {
    return PERSON_MINIAPPS + (search.startsWith("?") && search.length > 1 ? search : "");
  }
  return CONSOLE_MINIAPPS;
}
