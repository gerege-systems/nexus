/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Where a workspace switch lands: on the same screen when the new workspace has it, else on its twin
 * (a person's «Профайл» ↔ an organisation's), else on the nearest row of the new workspace's menu,
 * else its dashboard. The menu is read after the switch, so it is the new workspace's own.
 */

// A person's screen and an organisation's that are the same row, by path prefix.
const TWINS: [string, string][] = [
  ["/account/dashboard", "/organisation/dashboard"],
  ["/account/profile", "/settings/general"],
  ["/account/settings", "/settings"],
  ["/board/settings", "/board/org/settings"],
];
// The board's own screens (not in the menu): the parts each side has.
const BOARD_PERSON = ["/board", "/board/services", "/board/report", "/board/notifications", "/board/settings"];
const BOARD_PARTS = {
  person: ["details", "verify", "integrations", "install"],
  org: ["details", "access", "door", "billing", "storage", "integrations", "api"],
};

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);
const segments = (path: string) => path.split("/").filter(Boolean);

/** The path in the other kind of workspace: the twin's prefix swapped in, or the path itself. */
function twin(path: string, toHome: boolean): string {
  // The longest prefix first: /account/settings/… before /account/settings.
  for (const [person, org] of [...TWINS].sort((a, b) => b[0].length - a[0].length)) {
    const [from, to] = toHome ? [org, person] : [person, org];
    if (under(path, from)) return to + path.slice(from.length);
  }
  return path;
}

/** The board: its sections are the same on both sides, its settings' parts are not. */
function boardLanding(path: string, toHome: boolean): string {
  const target = twin(path, toHome);
  const settings = toHome ? "/board/settings" : "/board/org/settings";
  if (under(target, settings)) {
    const part = segments(target.slice(settings.length))[0];
    return part && BOARD_PARTS[toHome ? "person" : "org"].includes(part) ? `${settings}/${part}` : settings;
  }
  if (toHome) return BOARD_PERSON.some((p) => under(target, p) && p !== "/board") ? target : "/board";
  return under(target, "/board/org") || target === "/board/services" ? target : "/board/org";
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

export function landingAfterSwitch(path: string, toHome: boolean, menuPaths: string[]): string {
  const dashboard = toHome ? "/account/dashboard" : "/organisation/dashboard";
  if (under(path, "/board")) return boardLanding(path, toHome);
  const target = twin(path, toHome);
  if (menuPaths.some((row) => under(target, row))) return target;
  return nearest(target, menuPaths) ?? dashboard;
}
