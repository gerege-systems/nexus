/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * An organisation's screens are addressed by its id: /org/<id>/settings/access, not /org/settings/access
 * (docs/PORTALS.md, step 7). An id rather than the name, which an organisation may change: an old link still
 * opens, and the address does not spell out whose it is. A mail, a notification or a shared link then opens
 * in the right organisation, whichever one the session stands in.
 *
 * Only the id's first 8 characters go in the address (/org/e276a2a1/messages): a full UUID made it long, and
 * the address only has to tell apart the organisations of the one person reading it. A full id (an older
 * link) still names the same organisation — sameOrg compares by prefix.
 *
 * Code names a screen by its address without the id (/org/settings/access) and adds the id where it links;
 * an address that arrives without one — an older link, a redirect — is the session's organisation's
 * (next.config.ts rewrites it to ANY_ORG; app/(organisation)/org/[org]/layout.tsx puts the id in).
 */

/** The screens under /org, by their first segment. A second segment that is none of these is an id. */
export const ORG_SECTIONS = ["dashboard", "settings", "reports", "messages", "services"] as const;

/** What an address without an id is rewritten to: «the session's organisation, whichever it is». */
export const ANY_ORG = "_";

const WITH_ID = new RegExp(`^/org/(?!(?:${ORG_SECTIONS.join("|")})(?:[/?#]|$))([^/?#]+)`);

/** The organisation an address names: its id, ANY_ORG, or "" for an address with none. */
export function orgIdIn(pathname: string): string {
  return WITH_ID.exec(pathname)?.[1] ?? "";
}

/** The address without its organisation: /org/<id>/settings/access → /org/settings/access. */
export function withoutOrgId(pathname: string): string {
  return pathname.replace(WITH_ID, "/org");
}

/** How long the id is in an address. */
const SHORT = 8;

/** The id as an address carries it: its first 8 characters. */
export function shortOrgId(id: string): string {
  return id.slice(0, SHORT).toLowerCase();
}

/** Whether an address's id (short, or a full one from an older link) names the organisation with this id. */
export function sameOrg(addressed: string, id: string): boolean {
  const a = addressed.toLowerCase();
  return a.length >= SHORT && id.toLowerCase().startsWith(a);
}

/** An organisation's screen at its address: /org/settings/access → /org/<id>/settings/access. Anything else, and no id, as it is. */
export function withOrgId(id: string | undefined, path: string): string {
  if (!id || !(path === "/org" || path.startsWith("/org/") || path.startsWith("/org?"))) return path;
  return `/org/${encodeURIComponent(shortOrgId(id))}${withoutOrgId(path).slice("/org".length)}`;
}
