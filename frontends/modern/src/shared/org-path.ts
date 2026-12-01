/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * An organisation's screens are addressed by its slug: /org/<slug>/settings/access, not /org/settings/access
 * (docs/PORTALS.md, step 7). The slug rather than the id or the name: short, chosen when the organisation was
 * registered (its register by default), unique and never changed — an old link still opens. A mail, a
 * notification or a shared link then opens in the right organisation, whichever one the session stands in.
 * An address with the id in it (from before) still opens: app/(organisation)/org/[org] puts the slug in.
 *
 * Code names a screen by its address without the slug (/org/settings/access) and adds it where it links;
 * an address that arrives without one — an older link, a redirect — is the session's organisation's
 * (next.config.ts rewrites it to ANY_ORG; app/(organisation)/org/[org]/layout.tsx puts the slug in).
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

/** An organisation's screen at its address: /org/settings/access → /org/<id>/settings/access. Anything else, and no id, as it is. */
export function withOrgId(id: string | undefined, path: string): string {
  if (!id || !(path === "/org" || path.startsWith("/org/") || path.startsWith("/org?"))) return path;
  return `/org/${encodeURIComponent(id)}${withoutOrgId(path).slice("/org".length)}`;
}
