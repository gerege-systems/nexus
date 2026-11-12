/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * An address as it may leave the browser in an error report: where the person
 * was, without what the address carried.
 *
 * The query is where single-use references live (a setup token, a handover,
 * an e-ID session id). The fragment is where an embedded launch keeps its
 * token until the page has read it (src/shared/miniapp-guest.ts) — and a
 * fragment needs no `?` before it, so cutting at the `?` alone let it through.
 */
export function bareUrl(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}
