"use client";
import { cp } from "@/portals/admin/console/api";
import EIDReturn, { type EIDFinish } from "@/features/auth/eid-return";

/**
 * The console's same-device return. A console on a phone asks the CA to send
 * the e-ID app back to the deployment's registered page, which sends the
 * return on to here (src/app/(auth)/auth/eid/callback/eid-callback.tsx) — the origin that
 * holds the console's flow cookie and the note of the session it started.
 * Rendered by the console shell without its sign-in screen (Console.tsx), so
 * a return never starts a session of its own.
 */
const finish: EIDFinish = (note, sessionId, signal, verifier) =>
  note.kind === "cp-link" ? cp.linkEID(sessionId, signal, verifier) : cp.eidSignIn(sessionId, signal, verifier);

export default function ConsoleEIDCallback() {
  return <EIDReturn finish={finish} signedIn={cp.me} fallback="/cp" again="/cp" />;
}
