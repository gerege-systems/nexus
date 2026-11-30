/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Phase 1 of the P2P messenger (docs/MESSAGES_P2P.md): a WebRTC data channel between two parties of
// a conversation. The offer, the answer and the ICE candidates go through the server
// (POST …/signal → the other side's live stream) and are kept nowhere; what then flows on the channel
// never touches it. The one who dials offers; the other answers whatever offer comes to it.

import { onSignal, type LiveSignal } from "@/shared/live";
import { messagesApi } from "./api";
import { nearest, type IceRegion } from "./ice";
import { request } from "@/shared/api/request";

const DIAL_MS = 30_000;

/** Our TURN regions nearest this browser (ice.ts measured them), as RTCIceServers. */
export async function iceServers(): Promise<RTCIceServer[]> {
  const { regions } = await request<{ regions: IceRegion[] }>("/messages/ice");
  return nearest(regions).map((r) => ({ urls: r.urls, username: r.username, credential: r.credential }));
}

type Send = (conversation: string, to: string, data: object) => Promise<void>;

/**
 * One connection's half: sends what the local side makes, takes in what the other side sent. Local
 * candidates wait for `gate` (the dialer's offer on its way), so none reaches the other side first.
 */
export function wire(pc: RTCPeerConnection, conversation: string, peer: string, send: Send, gate: Promise<unknown> = Promise.resolve()) {
  pc.onicecandidate = (e) => {
    const candidate = e.candidate?.toJSON();
    if (candidate) void gate.then(() => send(conversation, peer, { candidate })).catch(() => undefined);
  };
  // Candidates may come before the offer or answer they belong to: held until it is set.
  const early: RTCIceCandidateInit[] = [];
  return async (s: LiveSignal) => {
    if (s.c !== conversation || s.from !== peer) return;
    const d = s.d as { type?: RTCSdpType; sdp?: string; candidate?: RTCIceCandidateInit };
    if (d.candidate) {
      if (pc.remoteDescription) await pc.addIceCandidate(d.candidate).catch(() => undefined);
      else early.push(d.candidate);
      return;
    }
    if (d.type !== "offer" && d.type !== "answer") return;
    await pc.setRemoteDescription({ type: d.type, sdp: d.sdp });
    for (const c of early.splice(0)) await pc.addIceCandidate(c).catch(() => undefined);
    if (d.type === "offer") {
      await pc.setLocalDescription(await pc.createAnswer());
      await send(conversation, peer, { type: "answer", sdp: pc.localDescription?.sdp });
    }
  };
}

function opened(channel: RTCDataChannel, pc: RTCPeerConnection, stop: () => void, ms: number): Promise<RTCDataChannel> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error("peer did not answer")), ms);
    const fail = (e: Error) => {
      clearTimeout(timer);
      stop();
      pc.close();
      reject(e);
    };
    channel.onopen = () => {
      clearTimeout(timer);
      stop();
      resolve(channel);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") fail(new Error("no path to the peer"));
    };
  });
}

/** Opens a data channel to `peer` (a message's sender_peer) in `conversation`. */
export async function dial(conversation: string, peer: string, label = "file", send: Send = messagesApi.signal, ms = DIAL_MS) {
  const pc = new RTCPeerConnection({ iceServers: await iceServers() });
  let offered!: () => void;
  const take = wire(pc, conversation, peer, send, new Promise<void>((r) => (offered = r)));
  const stop = onSignal((s) => void take(s));
  const channel = pc.createDataChannel(label, { ordered: true });
  const ready = opened(channel, pc, stop, ms);
  await pc.setLocalDescription(await pc.createOffer());
  await send(conversation, peer, { type: "offer", sdp: pc.localDescription?.sdp });
  offered();
  return ready;
}

/**
 * Answers every offer that comes to this page, handing each opened channel to `onChannel` with who
 * it is from. Returns the function that stops answering.
 */
export function answer(onChannel: (channel: RTCDataChannel, conversation: string, peer: string) => void, send: Send = messagesApi.signal) {
  // Each call by conversation and peer; a promise, so candidates that come while the ICE servers are
  // still being asked for wait for the same connection instead of opening another.
  const calls = new Map<string, Promise<(s: LiveSignal) => Promise<void>>>();
  let servers: Promise<RTCIceServer[]> | null = null;
  return onSignal(async (s) => {
    const key = `${s.c}:${s.from}`;
    let call = calls.get(key);
    if (!call) {
      if ((s.d as { type?: string }).type !== "offer") return;
      servers ??= iceServers().catch(() => []);
      call = servers.then((iceServers) => {
        const pc = new RTCPeerConnection({ iceServers });
        pc.ondatachannel = (e) => onChannel(e.channel, s.c, s.from);
        pc.onconnectionstatechange = () => {
          if (["failed", "closed"].includes(pc.connectionState)) calls.delete(key);
        };
        return wire(pc, s.c, s.from, send);
      });
      calls.set(key, call);
    }
    await (
      await call
    )(s);
  });
}
