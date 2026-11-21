/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Where a workspace switch lands: on the same screen when the new workspace has it, else on its twin
 * (a person's «Профайл» ↔ an organisation's), else on the nearest row of the new workspace's menu,
 * else its dashboard. A person's screens stand in the board's frame, an organisation's in the shell.
 * The menu is read after the switch, so it is the new workspace's own.
 */

import { organisationScreensVisible } from "@/shell/workspace-kind.mjs";
import { withOrgId, withoutOrgId } from "@/shared/org-path";

// A person's screen and an organisation's that are the same row, by path prefix. An organisation's are named
// without its id (src/shared/org-path.ts): the id is the workspace's, put in when the landing is known.
const TWINS: [string, string][] = [
  ["/account/dashboard", "/org/dashboard"],
  ["/account/profile", "/org/settings/general"],
  ["/account/settings", "/org/settings"],
  // The screens both portals have: the person's at /me, an organisation's under its id.
  ["/account/messages", "/org/messages"],
  ["/account/services", "/org/services"],
  // Signing is the person's own: an organisation has its services, not this one of them.
  ["/account/services/sign", "/org/services"],
];

/** The dashboard of a workspace of this kind: the organisation's (under its id), or the person's own (a home, no workspace, not known yet). */
export function dashboardFor(kind: string | undefined, id?: string): string {
  return organisationScreensVisible(kind) ? withOrgId(id, "/org/dashboard") : "/account/dashboard";
}

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);
const segments = (path: string) => path.split("/").filter(Boolean);

/** The path in the other kind of workspace: the twin's prefix swapped in, or the path itself. */
function twin(path: string, toHome: boolean): string {
  // The longest prefix of the side the path is on first (/account/settings/… before /me/settings); on a tie
  // the earlier pair.
  const pairs = TWINS.map(([person, org]) => (toHome ? [org, person] : [person, org]));
  for (const [from, to] of pairs.sort((a, b) => b[0].length - a[0].length)) {
    if (under(path, from)) return to + path.slice(from.length);
  }
  return path;
}

/** The menu row closest to `path`: the most leading path segments in common, at least one. */
export function nearest(path: string, rows: string[]): string | null {
  const want = segments(path);
  let best: string | null = null;
  let score = 0;
  for (const row of rows) {
    const have = segments(row);
    let n = 0;
    while (n < want.length && n < have.length && want[n] === have[n]) n++;
    if (n > score) [best, score] = [row, n];
  }
  return best;
}

/** `id` is the workspace being switched to: an organisation's screens are addressed under it. */
export function landingAfterSwitch(path: string, toHome: boolean, menuPaths: string[], id = ""): string {
  const dashboard = toHome ? "/account/dashboard" : withOrgId(id, "/org/dashboard");
  // The screen without the organisation it was in; the one switched to goes in when it is an organisation's.
  const logical = twin(withoutOrgId(path), toHome);
  const target = toHome ? logical : withOrgId(id, logical);
  if (menuPaths.some((row) => under(target, row))) return target;
  return nearest(target, menuPaths) ?? dashboard;
}
