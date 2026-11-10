"use client";
import { useEffect, useState } from "react";
import { api } from "@/shell/api";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import EIDReturn, { VERIFIER, type EIDFinish } from "@/features/auth/eid-return";
import { EidWait } from "@/features/auth/eid-wait";

/**
 * /auth/eid/callback — the address this relying party registered with the CA,
 * so every same-device approval comes back here (src/features/auth/eid-return.tsx).
 *
 * Which finish the page asks is the one the starting tab polls, named in the
 * note that tab wrote: a sign-in, a profile link or a binding. A console on a
 * phone returns here too — its own hostname is not one the CA lists — marked
 * `to=cp`; the flow cookie and the note are the console origin's, so the
 * return is sent on to /cp/eid/callback there with the id and the verifier and
 * nothing else. The console's host is this deployment's own
 * (CONTROL_PLANE_HOST, read by the server page), never the address's.
 */
const finish: EIDFinish = (note, sessionId, signal, verifier) => {
  switch (note.kind) {
    case "link":
      return api.linkEID(sessionId, signal, verifier);
    case "bind":
      if (note.binding) return api.bindingEIDPoll(note.binding, sessionId, signal, verifier);
      break;
    case "signin":
      return api.pollEID(sessionId, signal, verifier);
  }
  // A console's note on this origin, or a binding without its token: nothing
  // here can finish it, which is the answer a foreign session gets.
  return Promise.reject(Object.assign(new Error("not finished here"), { status: 403 }));
};

export function consoleReturn(search: string, consoleHost: string, protocol: string, developerHost = ""): string | null {
  const params = new URLSearchParams(search);
  const sid = params.get("sessionId") || params.get("session_id");
  // The developer site (developer.*) signs people in on its own host and is
  // marked `to=dev` by the API (validEIDCallback); its return page is this one,
  // on DEVELOPER_HOST, read by the server page like the console's host.
  const to = params.get("to");
  const target = to === "cp" && consoleHost ? `${consoleHost}/cp` : to === "dev" && developerHost ? `${developerHost}/auth` : "";
  if (!target || !sid) return null;
  const out = new URLSearchParams({ sessionId: sid });
  const v = params.get("userChallengeVerifier") ?? "";
  if (VERIFIER.test(v)) out.set("userChallengeVerifier", v);
  return `${protocol}//${target}/eid/callback?${out.toString()}`;
}

/**
 * A signature's return (`flow=pdfsign`, e-ID's demo's Web2App): not a sign-in —
 * the signing page that opened e-ID's app picks its ceremony up again.
 */
export function signReturn(search: string): string | null {
  return new URLSearchParams(search).get("flow") === "pdfsign" ? "/account/sign" : null;
}

/**
 * The iOS app's return (`to=app`) when iOS opened it in Safari instead of the
 * app — the associated domain is not (yet) known to the phone. Safari may open
 * the app's own scheme, which the e-ID app may not, so the page hands the
 * return on. Only the session id: the app finishes with its own poll.
 */
export function appReturn(search: string, appScheme: string): string | null {
  const params = new URLSearchParams(search);
  const sid = params.get("sessionId") || params.get("session_id");
  if (params.get("to") !== "app" || !/^[a-z][a-z0-9+.-]*$/.test(appScheme) || !sid || !/^[A-Za-z0-9_-]{1,128}$/.test(sid)) return null;
  return `${appScheme}://auth?${new URLSearchParams({ sessionId: sid }).toString()}`;
}

export default function EIDCallback({
  consoleHost = "",
  developerHost = "",
  appScheme = "",
}: {
  consoleHost?: string;
  developerHost?: string;
  appScheme?: string;
}) {
  const { eid, homeUrl: home } = useBrand();
  const { t } = useI18n();
  // Decided once, before the return page below reads (and clears) the address.
  const [forward] = useState(() =>
    typeof window === "undefined"
      ? null
      : (signReturn(location.search) ??
        consoleReturn(location.search, consoleHost, location.protocol, developerHost) ??
        appReturn(location.search, appScheme)),
  );
  useEffect(() => {
    if (forward) location.replace(forward);
  }, [forward]);
  if (forward) return <EidWait title={t("auth.callback.verifying")} text={t("auth.callback.checking", { eid: eid.name })} />;
  return <EIDReturn finish={finish} signedIn={api.getMe} fallback={home || "/account/dashboard"} again="/login" />;
}
