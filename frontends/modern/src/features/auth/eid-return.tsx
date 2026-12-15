"use client";
import { useEffect, useRef, useState } from "react";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { EID_SESSION_KEY, readEIDSession, type EIDSessionNote } from "@/features/auth/eid-session";
import { safeReturnPath } from "@/shared/safe-return-path.mjs";
import { EidWait } from "./eid-wait";

/**
 * Where the e-ID app sends the browser back — the page body of
 * /auth/eid/callback and of the console's /cp/eid/callback, which differ only
 * in which finish they ask (`finish`, by the note's kind), how they ask
 * whether the browser is signed in, and where they fall back to.
 *
 * The session id in the address is not proof of anything on its own: anyone
 * can start an e-ID session and mail this link to somebody else, and if the
 * poll below handed out a cookie to whoever asked, the person who clicked
 * would be signed in as the sender. So the page only polls an id this browser
 * itself started (src/features/auth/eid-login.tsx writes it before opening the app).
 * A mismatch is not fatal for a genuine sign-in: the tab that started the
 * session is polling too and completes on its own.
 *
 * That other tab usually wins. On a phone the e-ID app hands back to the same
 * browser, the tab that started the session is still polling, and it spends
 * the session first: it gets the cookie (or the link), and the note tying the
 * session to this browser is cleared — so this tab's poll is answered 403,
 * "started in another browser". It was not; it was simply finished. Before any
 * dead end (403, no id, a foreign id, the deadline) the page therefore asks
 * whether this browser is signed in now, and if it is, goes where the flow was
 * going. The redirect proves nothing about the id — only that the browser
 * already holds its own session — so it opens no door the checks above close.
 *
 * A return that is not this browser's and finds it signed out is not a
 * failure either. The approval landed somewhere else — another browser the
 * e-ID app chose, a new tab without the note, another phone after a push — and
 * the window that started the sign-in finishes it. The page says so plainly
 * rather than reporting an error the citizen did not make.
 *
 * After a same-device approval the e-ID app appends `userChallengeVerifier`,
 * whose hash is the challenge the phone signed. It goes with the finish, and
 * the API refuses a verifier that is not this approval's.
 */
// Between one answered poll and the next — see GAP in src/features/auth/eid-login.tsx.
const GAP = 400,
  RETRY = 2000,
  // How many times a 403 («already used») is asked again before the page says the approval landed elsewhere.
  SPENT_RETRIES = 3;
// The API's own bounds (eidrp.ValidUserChallengeVerifier); anything else is
// not sent rather than refused.
export const VERIFIER = /^[A-Za-z0-9_-]{16,128}$/;

export type EIDFinish = (note: EIDSessionNote, sessionId: string, signal: AbortSignal, verifier?: string) => Promise<{ state: string }>;

export default function EIDReturn({
  finish,
  signedIn,
  fallback,
  again,
}: {
  finish: EIDFinish;
  signedIn: () => Promise<unknown>;
  fallback: string;
  again: string;
}) {
  const { eid } = useBrand();
  const { t } = useI18n();
  // The callers' functions, held so that a re-render with new ones neither
  // restarts the poll below nor needs it in the effect's dependencies.
  const calls = useRef({ finish, signedIn });
  useEffect(() => {
    calls.current = { finish, signedIn };
  }, [finish, signedIn]);
  // The id is read once, when the page mounts, and kept here: it is taken out
  // of the address straight away (single-use, no business in history or in a
  // screenshot), so anything that reads the address a second time finds
  // nothing. The effect below used to do that — it depended on `t`, and `t`
  // is remade whenever a dictionary loads (an optional locale, a route's own
  // words), so the second run found no id and told a citizen who had just
  // approved on their phone that no sign-in request was found.
  const [{ sid, verifier }] = useState(() => {
    if (typeof window === "undefined") return { sid: null, verifier: undefined };
    const params = new URLSearchParams(location.search);
    const found = params.get("sessionId") || params.get("session_id");
    const v = params.get("userChallengeVerifier") ?? "";
    if (found) history.replaceState(null, "", location.pathname);
    return { sid: found, verifier: VERIFIER.test(v) ? v : undefined };
  });
  // A key, translated at render time, so the effect needs nothing from i18n.
  const [error, setError] = useState<"" | "auth.callback.missing" | "web.eid.returned_elsewhere" | "auth.message.expired">("");
  // The platform's own refusal, in its words (SIGN_IN_REFUSED): not a key.
  const [refusal, setRefusal] = useState("");
  useEffect(() => {
    let stopped = false,
      gone = false;
    let deadline: ReturnType<typeof setTimeout> | undefined = undefined;
    let inflight: AbortController | null = null;
    // One end only: the first thing to stop the page wins, and nothing set up
    // below fires after it — a 403 answered with "foreign" used to be
    // followed, three minutes later, by the backstop asking /auth/me again and
    // rewriting the reason to "expired".
    const halt = () => {
      stopped = true;
      inflight?.abort();
      inflight = null;
      if (deadline) clearTimeout(deadline);
    };
    let note: EIDSessionNote | null = null;
    try {
      note = readEIDSession();
    } catch {
      /* storage blocked: treat as foreign */
    }
    const mine = !!sid && note?.sessionId === sid;
    // Where the flow was headed, noted by the tab that started it — only for
    // the session this browser started, and only a same-origin path. A full
    // navigation, because /oauth2/* is the API's, not a page of this app.
    const done = () => {
      try {
        if (mine) localStorage.removeItem(EID_SESSION_KEY);
      } catch {}
      location.replace(safeReturnPath(mine ? note?.next : undefined, fallback));
    };
    // Every dead end comes through here: signed in after all → on to where
    // the flow was going; otherwise the reason it stopped.
    const settle = async (reason: Exclude<typeof error, "">) => {
      if (stopped) return;
      halt();
      // Whatever follows, this browser's note has done its work; a binding's
      // token in it does not outlive the attempt.
      try {
        if (mine) localStorage.removeItem(EID_SESSION_KEY);
      } catch {}
      let isSignedIn = false;
      try {
        await calls.current.signedIn();
        isSignedIn = true;
      } catch {
        /* not signed in, or cannot tell: say what stopped it */
      }
      if (gone) return;
      if (isSignedIn) done();
      else setError(reason);
    };
    if (!sid) {
      void settle("auth.callback.missing");
      return () => {
        gone = true;
      };
    }
    if (!mine || !note) {
      void settle("web.eid.returned_elsewhere");
      return () => {
        gone = true;
      };
    }
    const own = note;
    // One check at a time, as in src/features/auth/eid-login.tsx: the API holds each
    // poll open for up to 25s, so a fixed 2s interval stacked a dozen of them
    // per citizen and spent the per-IP poll limit that NAT neighbours share.
    let again = 0;
    const loop = async () => {
      while (!stopped) {
        let pause = GAP;
        const control = new AbortController();
        inflight = control;
        try {
          const res = await calls.current.finish(own, sid, control.signal, verifier);
          if (stopped) return;
          if (res.state === "COMPLETE") {
            halt();
            done();
            return;
          }
          if (res.state === "EXPIRED" || res.state === "REFUSED") {
            halt();
            try {
              localStorage.removeItem(EID_SESSION_KEY);
            } catch {}
            setError("auth.message.expired");
            return;
          }
        } catch (e) {
          if (stopped) return;
          // 403 is an answer, not a dropped connection: the tab that started
          // the session has spent it (see above), or another browser started it.
          const failure = e as { status?: number; code?: string; message?: string };
          // A refusal is the answer for this person, whichever tab asks: a
          // private platform with no account for them, a full organisation.
          if (failure?.status === 403 && failure.code === "SIGN_IN_REFUSED") {
            halt();
            try {
              localStorage.removeItem(EID_SESSION_KEY);
            } catch {}
            setRefusal(failure.message || "");
            return;
          }
          // Spent already. Signed in by then (another tab of this browser finished): on at once. Otherwise asked
          // again a few times: the API signs this browser in again for a while when the answer of the poll that
          // spent it never landed (eid_flow_refinish, docs/LOGIN_PATHS.md), and a poll that came at the same
          // instant as that one finds it not yet written down.
          if (failure?.status === 403) {
            const already = await calls.current.signedIn().then(
              () => true,
              () => false,
            );
            if (stopped || gone) return;
            if (already) {
              halt();
              done();
              return;
            }
            if (++again > SPENT_RETRIES) {
              void settle("web.eid.returned_elsewhere");
              return;
            }
            pause = RETRY / 2;
          } else {
            // Anything else is transient; the next round asks again — after the
            // old 2s, so a failure that comes back at once (offline, 429) does
            // not turn into a request every GAP.
            pause = RETRY;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, pause));
      }
    };
    void loop();
    // Backstop: the e-ID app may never answer (closed, no network). Three
    // minutes is past its own session lifetime, so waiting longer tells nothing.
    deadline = setTimeout(() => void settle("auth.message.expired"), 3 * 60 * 1000);
    return () => {
      halt();
      gone = true;
    };
  }, [sid, verifier, fallback]);
  const back = <a href={again}>{t("auth.callback.again")}</a>;
  if (refusal) return <EidWait title={refusal} action={back} />;
  if (error) return <EidWait title={t(error)} action={back} />;
  return <EidWait title={t("auth.callback.verifying")} text={t("auth.callback.checking", { eid: eid.name })} />;
}
