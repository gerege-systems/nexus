/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The signature and stamp images a signer adopted (src/features/esign/adopt-mark.tsx).
 *
 * Kept for the tab's session and for the person who adopted them. A phone
 * signing with e-ID leaves the tab for e-ID's app and comes back to a fresh
 * load between documents, so memory alone would ask for the mark again each
 * time; `sessionStorage` survives that and ends with the tab. It is not
 * `localStorage`: an image of somebody's signature has no business outliving
 * the session on a desk other people use. Signing out forgets it
 * (src/shell/sign-out.ts), and a session that ended some other way leaves
 * nothing the next person can read — the stored mark names its owner.
 */
const KEY = "esign-adopted";

export type Adopted = { signature?: string; stamp?: string; name?: string };

// Before 2026-11-12 the marks sat in localStorage under the same key, for
// whoever used the browser next. Whatever is still there goes on load.
if (typeof window !== "undefined") {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Storage is closed to this page (a private mode, a sandboxed frame): nothing was kept.
  }
}

/** What `owner` (the signed-in person's id) adopted in this tab; nothing for anybody else. */
export function loadAdopted(owner: string | undefined): Adopted {
  if (!owner) return {};
  try {
    const { owner: kept, ...adopted } = JSON.parse(window.sessionStorage.getItem(KEY) || "{}") as Adopted & { owner?: string };
    return kept === owner ? adopted : {};
  } catch {
    return {};
  }
}

/** Keeps `adopted` for `owner` until the tab closes or they sign out. */
export function saveAdopted(owner: string | undefined, adopted: Adopted) {
  if (!owner) return;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ ...adopted, owner }));
  } catch {
    // No storage, or no room for the image: the mark is still put on this document.
  }
}

/** Forgets the adopted marks: the person signed out. */
export function forgetAdopted() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
