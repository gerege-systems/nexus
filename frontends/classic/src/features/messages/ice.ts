/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Phase 0 of the P2P messenger (docs/MESSAGES_P2P.md): measure, before building on it, how this
// browser's network reaches our TURN regions — the best ICE candidate each gives, the round trip,
// and whether the NAT maps one local port to the same public port for every server (direct P2P
// works) or a new one per server (symmetric: only TURN gets through). Nothing is sent to a peer.

import { useEffect } from "react";

import { request } from "@/shared/api/request";

export interface IceRegion {
  region: string;
  urls: string[];
  username: string;
  credential: string;
}

type Best = "host" | "srflx" | "relay" | "none";
export type Nat = "open" | "symmetric" | "unknown";

const PROBE_MS = 5000;
const EVERY_MS = 24 * 3600 * 1000;
const KEY = "nexus.ice-probe";

/** The best path a set of gathered candidate types offers: a public mapping beats a relay. */
export function bestOf(types: Iterable<string>): Best {
  const seen = new Set(types);
  for (const t of ["srflx", "relay", "host"] as const) if (seen.has(t)) return t;
  return "none";
}

/** The NAT's mapping, from the public ports two different STUN servers saw for one local socket. */
export function natOf(ports: number[]): Nat {
  if (ports.length < 2) return "unknown";
  return new Set(ports).size === 1 ? "open" : "symmetric";
}

interface Gathered {
  types: string[];
  /** ms to the first server-reflexive or relay answer; 0 when none came. */
  rtt: number;
  /** srflx candidates' public ports. */
  ports: number[];
}

async function gather(servers: RTCIceServer[]): Promise<Gathered> {
  const pc = new RTCPeerConnection({ iceServers: servers });
  const out: Gathered = { types: [], rtt: 0, ports: [] };
  const start = performance.now();
  try {
    pc.createDataChannel("probe");
    const done = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, PROBE_MS);
      pc.onicecandidate = (e) => {
        if (!e.candidate) {
          clearTimeout(timer);
          resolve();
          return;
        }
        const type = e.candidate.type ?? "";
        out.types.push(type);
        if (type !== "host" && !out.rtt) out.rtt = Math.round(performance.now() - start);
        if (type === "srflx" && e.candidate.port) out.ports.push(e.candidate.port);
      };
    });
    await pc.setLocalDescription(await pc.createOffer());
    await done;
  } finally {
    pc.close();
  }
  return out;
}

function due(now: number): boolean {
  try {
    return now - Number(localStorage.getItem(KEY) ?? 0) > EVERY_MS;
  } catch {
    return false;
  }
}

const RTT_KEY = "nexus.ice-rtt";

/** Each region's round trip from this browser, from the day's probe; unreachable ones last. */
function remember(results: { region: string; best: string; rtt_ms: number }[]) {
  const rtt = Object.fromEntries(results.map((r) => [r.region, r.best === "none" || !r.rtt_ms ? 1e9 : r.rtt_ms]));
  try {
    localStorage.setItem(RTT_KEY, JSON.stringify(rtt));
  } catch {
    // Without storage every region is as near as any other.
  }
}

/** The regions nearest this browser first, at most two (phase 5): the rest only slow ICE down. */
export function nearest<T extends { region: string }>(regions: T[]): T[] {
  let rtt: Record<string, number> = {};
  try {
    rtt = JSON.parse(localStorage.getItem(RTT_KEY) ?? "{}") as Record<string, number>;
  } catch {
    // As listed, then.
  }
  const at = (r: T) => rtt[r.region] ?? 1e8;
  return [...regions].sort((a, b) => at(a) - at(b)).slice(0, 2);
}

/** Probes once a day per browser; quiet on every failure — it is a measurement, not a feature. */
export async function probeICE(): Promise<void> {
  if (typeof RTCPeerConnection === "undefined" || !due(Date.now())) return;
  try {
    localStorage.setItem(KEY, String(Date.now()));
    const { regions } = await request<{ regions: IceRegion[] }>("/messages/ice");
    if (!regions.length) return;
    const results = await Promise.all(
      regions.map(async (r) => {
        const g = await gather([{ urls: r.urls, username: r.username, credential: r.credential }]);
        return { region: r.region, best: bestOf(g.types), rtt_ms: g.rtt };
      }),
    );
    remember(results);
    // One socket against two regions' STUN: the same public port twice means the mapping does not
    // depend on the server, and two peers behind such NATs can reach each other directly.
    const stun = regions.slice(0, 2).map((r) => ({ urls: r.urls.filter((u) => u.startsWith("stun:")) }));
    const nat = stun.length < 2 ? "unknown" : natOf((await gather(stun)).ports);
    await request("/messages/ice/report", {
      method: "POST",
      body: JSON.stringify({ regions: results, nat }),
    });
  } catch {
    // The next day's probe tries again.
  }
}

/** Runs the day's probe a moment after the messenger opens, so it never competes with the screen. */
export function useICEProbe(): void {
  useEffect(() => {
    const timer = setTimeout(() => void probeICE(), 3000);
    return () => clearTimeout(timer);
  }, []);
}
