"use client";

/**
 * What the developer console reads once, for the goals' states on the left and the goals themselves: the signed-in
 * person (null for a stranger, who reads the goals and is asked to sign in), this workspace's OAuth2 clients, the
 * person's CA applications, and «Апп бүтээх»'s steps — a guide with nothing on the server to count, so its ticks are
 * this browser's.
 */
import { createContext, useCallback, useContext, useState } from "react";
import { api, type OAuth2Client } from "@/shell/api";
import { request } from "@/shared/api/client";
import { useResource } from "@/shared/hooks/use-resource";

export type Me = Awaited<ReturnType<typeof api.getMe>>;
export type Receipt = {
  id: string;
  ca_application_id: string;
  org_name: string;
  purpose: string;
  status: string;
  created_at: string;
  review_note?: string;
  reviewed_at?: string | null;
};
export type GoalId = "build" | "login" | "eid";

export type DevData = {
  me: Me | null;
  apps: OAuth2Client[];
  receipts: Receipt[];
  loaded: boolean;
  reload: () => Promise<void>;
  /** «Апп бүтээх»'s steps ticked in this browser. */
  built: string[];
  setBuilt: (ids: string[]) => void;
  /** The front page: on a phone the goals are the screen, the middle and the steps hidden. */
  home: boolean;
  /** The documentation: the docs site's page, or this site's reference. */
  docs: string;
};

const empty: DevData = {
  me: null,
  apps: [],
  receipts: [],
  loaded: false,
  reload: async () => {},
  built: [],
  setBuilt: () => {},
  home: false,
  docs: "/dev/docs",
};
export const DevContext = createContext<DevData>(empty);
export const useDev = () => useContext(DevContext);

const BUILT = "nexus.dev.build";
export const BUILD_STEPS = ["rule", "module", "manifest", "publish"];

/** A client a person signs in with (authorization_code), as against a machine key. */
export const signInApp = (a: OAuth2Client) => a.grant_types.includes("authorization_code");

/** The sign-in goal's four steps for one app: named, a return address, more than openid asked, switched on. */
export const loginDone = (a?: OAuth2Client) =>
  a ? [true, a.redirect_uris.length > 0, a.scopes.length > 1, !a.disabled] : [false, false, false, false];

/** The newest application first. */
export const latest = (rows: Receipt[]) => [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

/** The e-ID goal's five steps: the form's four once sent, the operator's decision. */
export const eidDone = (r?: Receipt) => (r ? [true, true, true, true, r.status === "APPROVED"] : [false, false, false, false, false]);

export function goalDone(d: DevData, id: GoalId): boolean[] {
  if (id === "build") return BUILD_STEPS.map((s) => d.built.includes(s));
  if (id === "login") return loginDone(d.apps.find(signInApp));
  return eidDone(latest(d.receipts));
}

/** The main site beside developer.<domain>: where the App Store and an organisation's settings are. */
export const mainSite = () => (typeof window === "undefined" ? "" : window.location.origin.replace("://developer.", "://"));

export function useDevLoad(me: Me | null, home: boolean, docs: string): DevData {
  const { data, loading, reload } = useResource<{ apps: OAuth2Client[]; receipts: Receipt[] }>(
    async () =>
      me
        ? {
            // A member without developer.read sees no clients rather than an error: the goals still read.
            apps: (await api.getSSOClients().catch(() => [])) || [],
            receipts: (await request<Receipt[]>("/me/rp-applications").catch(() => [])) || [],
          }
        : { apps: [], receipts: [] },
    { initial: { apps: [], receipts: [] } },
  );
  // Read at once: the frame is drawn only on the client, after the session is known, so there is no server render to match.
  const [built, setBuiltState] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(BUILT) || "[]") as string[];
    } catch {
      // No storage (a private window): the ticks live for this visit only.
      return [];
    }
  });
  const setBuilt = useCallback((ids: string[]) => {
    setBuiltState(ids);
    try {
      localStorage.setItem(BUILT, JSON.stringify(ids));
    } catch {
      // As above.
    }
  }, []);
  return { me, ...data, loaded: !loading, reload, built, setBuilt, home, docs };
}
