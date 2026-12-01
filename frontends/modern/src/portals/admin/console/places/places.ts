/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's three places (esign's console design): «Анхаарах», «Байгууллага, хүн», «Тохиргоо». The menu the core
// serves (GET /apps/menus, backend/internal/console/apps/builtin.go) is not changed; its rows are assigned to the
// places here, by address. An address this table does not know — an installed console app — is a row of Тохиргоо ›
// «Хэрэглэгчдэд хүрэх».

import type { ConsoleTile } from "../api";

export type Place = "attention" | "orgs" | "settings";

/** Which place an address belongs to. */
export function placeOf(path: string): Place {
  if (/^\/cp\/(tenants|people)(\/|$)/.test(path)) return "orgs";
  if (path === "/cp" || path === "/" || /^\/cp\/ops\/monitoring(\/|$)/.test(path)) return "attention";
  return "settings";
}

/** The place's own root, where a phone shows its list (a computer opens the first row beside it). */
export function atRoot(path: string, at: string | null): boolean {
  return ((path === "/cp" || path === "/") && !at) || path === "/cp/tenants" || path === "/cp/people" || path === "/cp/settings";
}

/** Addresses of the menu that are drawn elsewhere than a Тохиргоо row: «Анхаарах»'s, the lists', the account popup. */
const ELSEWHERE =
  /^\/cp(\/(start|inbox|profile|tenants|people|config\/account|ops|ops\/(alerts|jobs|backups|usage|schedules|monitoring.*)))?$/;

/** Тохиргоо's rows the core's own menu names, in the design's order; `group` is the heading they stand under. */
export const SETTINGS_ROWS: { id: string; href: string; group: "platform" | "reach"; menu: boolean; may?: string }[] = [
  { id: "operators", href: "/cp/operators", group: "platform", menu: true, may: "operator.read" },
  { id: "config", href: "/cp/config", group: "platform", menu: true },
  { id: "updates", href: "/cp/ops/updates", group: "platform", menu: true },
  { id: "audit", href: "/cp/audit", group: "platform", menu: false, may: "audit.read" },
  { id: "announcements", href: "/cp/announcements", group: "reach", menu: true },
  { id: "rp", href: "/cp/rp-applications", group: "reach", menu: false },
];

/** The rows under «Шинэчлэл, апп» while it is open: the core, the packages, the App Store. */
export const UPDATE_PARTS = ["/cp/ops/updates", "/cp/ops/packages", "/cp/apps"];

/** Every address the menu serves. */
export function menuHrefs(tiles: ConsoleTile[]): string[] {
  return tiles.flatMap((tile) => (tile.sections ?? []).flatMap((s) => (s.items ?? []).map((i) => i.href)));
}

/** The menu's rows no place claims — an installed app's console: a row of «Хэрэглэгчдэд хүрэх» each. */
export function appRows(tiles: ConsoleTile[]): { href: string; label: string; literal: boolean; icon: string }[] {
  const known = new Set([...SETTINGS_ROWS.map((r) => r.href), ...UPDATE_PARTS]);
  return tiles.flatMap((tile) =>
    (tile.sections ?? []).flatMap((s) =>
      (s.items ?? [])
        .filter((i) => i.href && !known.has(i.href) && !ELSEWHERE.test(i.href))
        .map((i) => ({ href: i.href, label: i.label, literal: !!tile.literal, icon: i.icon })),
    ),
  );
}

/** Whether `path` is `href` or under it. */
export const under = (path: string, href: string) => path === href || path.startsWith(href + "/");
