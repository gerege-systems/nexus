/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Where a workspace switch lands (the user, 2026-11-22, second word): where the person last was on that side — an
 * organisation's screen they were on (the same menu in the next organisation they open), or their own page last
 * seen at home; the side's «Нүүр» until there is one. Remembered in this browser (./user-menu records it).
 */

import { organisationScreensVisible } from "@/shell/workspace-kind.mjs";
import { withOrgId } from "@/shared/org-path";

/** The dashboard of a workspace of this kind: the organisation's (under its id), or the person's own (a home, no workspace, not known yet). */
export function dashboardFor(kind: string | undefined, id?: string): string {
  return organisationScreensVisible(kind) ? withOrgId(id, "/org/dashboard") : "/account/dashboard";
}

const KEY = { home: "gerege_last_home_path", org: "gerege_last_org_path" };
// A path of plain segments: what is read back is an address on this site, never another host's.
const SAFE = /^(\/[\w-]+)+$/;

/** Notes the page on screen for its side: a person's own (/account/…), or an organisation's without its id (/org/<id>/x → /x). */
export function rememberPlace(pathname: string, home: boolean) {
  const place = home ? (pathname.startsWith("/account/") ? pathname : "") : (pathname.match(/^\/org\/[^/]+(\/.+)$/)?.[1] ?? "");
  if (!SAFE.test(place)) return;
  try {
    localStorage.setItem(home ? KEY.home : KEY.org, place);
  } catch {}
}

/**
 * Where a switch to a home, or to the organisation at `slug`, lands. `menus`: the organisation's menu rows as its
 * session sees them (GET /menus, what this person may open there) — the screen last seen when it is one of them, else
 * the nearest that is (closestPlace).
 */
export function landingFor(home: boolean, slug?: string, menus?: { path?: string }[]): string {
  let place = "";
  try {
    place = localStorage.getItem(home ? KEY.home : KEY.org) ?? "";
  } catch {}
  if (!SAFE.test(place)) return home ? "/account/dashboard" : withOrgId(slug, "/org/dashboard");
  if (home) return place;
  return withOrgId(slug, `/org${menus ? closestPlace(place, menus, slug) : place}`);
}

// An organisation's screens that are not menu rows of their own: every member has them.
const ALWAYS = ["/dashboard", "/reports", "/messages/notifications", "/messages/received"];

/**
 * The screen nearest `place` (under the organisation, no id: /settings/members) among those it has: `place` itself;
 * the screen it is under (a record's page → its list); the first of the same section (/settings/…); else «Нүүр».
 */
export function closestPlace(place: string, menus: { path?: string }[], slug?: string): string {
  const own = (path: string) => {
    const rest = path.replace(/^\/org(?=\/)/, "");
    return slug && rest.startsWith(`/${slug}/`) ? rest.slice(slug.length + 1) : rest;
  };
  const have = [...menus.flatMap((m) => (m.path?.startsWith("/org/") ? [own(m.path)] : [])), ...ALWAYS];
  const under = have.filter((p) => place === p || place.startsWith(`${p}/`)).sort((a, b) => b.length - a.length)[0];
  if (under) return under;
  const section = place.split("/")[1];
  return have.find((p) => p.split("/")[1] === section) ?? "/dashboard";
}
