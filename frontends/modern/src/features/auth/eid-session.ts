/**
 * Where the browser notes which e-ID session it started.
 *
 * localStorage rather than sessionStorage on purpose: the e-ID app hands the
 * browser back in a new tab, and sessionStorage is per tab. What the callback
 * page checks is "did this browser start this session", and the origin-wide
 * store is the one that can answer.
 */
export const EID_SESSION_KEY = "gerege_eid_session";

/**
 * The note is `{session_id, next, kind, binding}`: where the sign-in was headed
 * travels with it, because on a phone the e-ID app opens the callback in a new
 * tab that never saw the login page's `?next=`. A third-party "Sign in with
 * e-ID" (`/login?next=/oauth2/auth?…`) otherwise landed on /profile and the
 * OAuth flow never finished. Older builds wrote the bare session id; that
 * still reads, with no `next`.
 *
 * `kind` says which finish the return page asks — the one the starting tab
 * polls: a sign-in (absent, as older builds wrote it), a profile link, a
 * binding (whose token is `binding`: the finish names it, and the browser's
 * cookie proves it was handed here), or on the console's own origin a console
 * sign-in or link (/cp/eid/callback).
 */
export type EIDReturnKind = "signin" | "link" | "bind" | "cp-signin" | "cp-link";
export type EIDSessionNote = { sessionId: string; next?: string; kind: EIDReturnKind; binding?: string };

const KINDS: readonly EIDReturnKind[] = ["signin", "link", "bind", "cp-signin", "cp-link"];

export function writeEIDSession(sessionId: string, next: string, kind: EIDReturnKind = "signin", binding?: string): void {
  localStorage.setItem(EID_SESSION_KEY, JSON.stringify({ session_id: sessionId, next, kind, binding }));
}

export function readEIDSession(): EIDSessionNote | null {
  const raw = localStorage.getItem(EID_SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const { session_id, next, kind, binding } = parsed as { session_id?: unknown; next?: unknown; kind?: unknown; binding?: unknown };
      if (typeof session_id !== "string" || !session_id) return null;
      return {
        sessionId: session_id,
        next: typeof next === "string" ? next : undefined,
        kind: KINDS.includes(kind as EIDReturnKind) ? (kind as EIDReturnKind) : "signin",
        binding: typeof binding === "string" && binding ? binding : undefined,
      };
    }
  } catch {
    /* not JSON: the old plain-string note */
  }
  return { sessionId: raw, kind: "signin" };
}
