import { describe, expect, it, vi } from "vitest";

import { wire } from "@/features/messages/peer";

function fakePC() {
  const log: string[] = [];
  const pc = {
    remoteDescription: null as RTCSessionDescriptionInit | null,
    localDescription: null as RTCSessionDescriptionInit | null,
    onicecandidate: null as ((e: { candidate: { toJSON(): RTCIceCandidateInit } | null }) => void) | null,
    setRemoteDescription: vi.fn(async (d: RTCSessionDescriptionInit) => {
      pc.remoteDescription = d;
      log.push(`remote ${d.type}`);
    }),
    addIceCandidate: vi.fn(async (c: RTCIceCandidateInit) => void log.push(`candidate ${c.candidate}`)),
    createAnswer: vi.fn(async () => ({ type: "answer" as const, sdp: "a" })),
    setLocalDescription: vi.fn(async (d: RTCSessionDescriptionInit) => {
      pc.localDescription = d;
    }),
  };
  return { pc, log };
}

describe("a P2P connection's signalling", () => {
  it("holds a candidate that comes before the offer, then answers", async () => {
    const { pc, log } = fakePC();
    const send = vi.fn(async () => undefined);
    const take = wire(pc as unknown as RTCPeerConnection, "c1", "p1", send);
    await take({ c: "c1", from: "p1", d: { candidate: { candidate: "x" } } });
    expect(log).toEqual([]);
    await take({ c: "c1", from: "p1", d: { type: "offer", sdp: "o" } });
    expect(log).toEqual(["remote offer", "candidate x"]);
    expect(send).toHaveBeenCalledWith("c1", "p1", { type: "answer", sdp: "a" });
  });

  it("ignores another conversation's or another peer's signal", async () => {
    const { pc, log } = fakePC();
    const take = wire(
      pc as unknown as RTCPeerConnection,
      "c1",
      "p1",
      vi.fn(async () => undefined),
    );
    await take({ c: "c2", from: "p1", d: { type: "offer", sdp: "o" } });
    await take({ c: "c1", from: "p2", d: { type: "offer", sdp: "o" } });
    expect(log).toEqual([]);
  });

  it("sends its own candidates only once the gate opens", async () => {
    const { pc } = fakePC();
    const send = vi.fn(async () => undefined);
    let open!: () => void;
    wire(pc as unknown as RTCPeerConnection, "c1", "p1", send, new Promise<void>((r) => (open = r)));
    pc.onicecandidate?.({ candidate: { toJSON: () => ({ candidate: "mine" }) } });
    await Promise.resolve();
    expect(send).not.toHaveBeenCalled();
    open();
    await new Promise((r) => setTimeout(r, 0));
    expect(send).toHaveBeenCalledWith("c1", "p1", { candidate: { candidate: "mine" } });
  });
});
