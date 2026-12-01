import { beforeEach, describe, expect, it, vi } from "vitest";

const dialed: { channel?: FakeChannel; byPeer?: Record<string, FakeChannel> } = {};
vi.mock("@/features/messages/peer", () => ({
  dial: vi.fn(async (_c: string, peer: string) => dialed.byPeer?.[peer] ?? dialed.channel),
  answer: vi.fn(() => () => undefined),
}));

vi.mock("@/features/messages/api", () => ({
  messagesApi: {
    relayGet: vi.fn(async () => Promise.reject(new Error("404"))),
    relayPut: vi.fn(),
    held: vi.fn(async () => undefined),
    holders: vi.fn(async () => ["sender", "colleague"]),
  },
}));

import { CHUNK, FileGone, fetchFile, give, keep, rootOf, seal, unseal } from "@/features/messages/files";
import { dial } from "@/features/messages/peer";
import { messagesApi } from "@/features/messages/api";

/** give() once the receiver has dialled: before that nobody listens on the channel. */
async function giveWhenDialled(giver: FakeChannel, conversation: string) {
  await vi.waitFor(() => expect(dial).toHaveBeenCalled());
  await give(giver as unknown as RTCDataChannel, conversation);
}

/** Two ends of a data channel in memory: what one sends, the other's onmessage gets. */
class FakeChannel {
  readyState = "open";
  bufferedAmount = 0;
  bufferedAmountLowThreshold = 0;
  binaryType = "arraybuffer";
  other?: FakeChannel;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onopen: (() => void) | null = null;
  onbufferedamountlow: (() => void) | null = null;
  constructor(public label: string) {}
  send(data: string | ArrayBuffer) {
    const copy = typeof data === "string" ? data : data.slice(0);
    queueMicrotask(() => this.other?.onmessage?.({ data: copy }));
  }
  close() {
    this.readyState = "closed";
  }
}

function pair(label: string) {
  const a = new FakeChannel(label);
  const b = new FakeChannel(label);
  a.other = b;
  b.other = a;
  return [a, b] as const;
}

const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 7) % 251);

describe("a file over a data channel", () => {
  beforeEach(() => {
    dialed.channel = undefined;
    dialed.byPeer = undefined;
    vi.mocked(dial).mockClear();
  });

  it("arrives whole and checked, in chunks of CHUNK", async () => {
    const data = bytes(CHUNK * 2 + 123);
    const root = await rootOf([data.slice(0, CHUNK).buffer, data.slice(CHUNK, 2 * CHUNK).buffer, data.slice(2 * CHUNK).buffer]);
    const a = { id: "f1", name: "x.bin", size: data.length, type: "application/octet-stream", root };
    await keep("c1", "f1", new Blob([data]));
    const [giver, taker] = pair("file:f1");
    dialed.channel = taker;
    const seen: number[] = [];
    const got = fetchFile("c2", "peer", a, (n) => seen.push(n));
    await giveWhenDialled(giver, "c1");
    const blob = await got;
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(data);
    expect(seen.at(-1)).toBe(data.length);
  });

  it("refuses bytes that are not the file the message names", async () => {
    const data = bytes(1000);
    await keep("c1", "f2", new Blob([data]));
    const a = { id: "f2", name: "x", size: 1000, type: "text/plain", root: "00".repeat(32) };
    const [giver, taker] = pair("file:f2");
    dialed.channel = taker;
    const got = fetchFile("c3", "peer", a, () => undefined);
    await giveWhenDialled(giver, "c1");
    await expect(got).rejects.toThrow("does not match");
  });

  it("says so when the holder no longer has it, or it was sent in another conversation", async () => {
    await keep("c1", "f3", new Blob([bytes(10)]));
    const a = { id: "f3", name: "x", size: 10, type: "text/plain", root: "00".repeat(32) };
    vi.mocked(messagesApi.holders).mockResolvedValueOnce([]);
    const [giver, taker] = pair("file:f3");
    dialed.channel = taker;
    const got = fetchFile("c4", "peer", a, () => undefined);
    await giveWhenDialled(giver, "other-conversation");
    await expect(got).rejects.toBeInstanceOf(FileGone);
  });

  it("seals each chunk for the relay and opens it back, and a changed byte does not open", async () => {
    const data = bytes(CHUNK + 500);
    const a = {
      id: "f4",
      name: "x",
      size: data.length,
      type: "text/plain",
      root: "",
      key: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))),
    };
    const sealed = new Uint8Array(await (await seal(a, new Blob([data]))).arrayBuffer());
    expect(sealed.byteLength).toBe(data.length + 2 * 16);
    const opened = await unseal(a, sealed.buffer);
    expect(new Uint8Array(await new Blob(opened).arrayBuffer())).toEqual(data);
    sealed[10] ^= 1;
    await expect(unseal(a, sealed.buffer)).rejects.toThrow();
  });

  it("comes from another holder when the sender no longer has it", async () => {
    const data = bytes(CHUNK + 9);
    const root = await rootOf([data.slice(0, CHUNK).buffer, data.slice(CHUNK).buffer]);
    const a = { id: "f5", name: "x", size: data.length, type: "text/plain", root };
    await keep("c1", "f5", new Blob([data]));
    const [senderSide, fromSender] = pair("file:f5");
    const [colleagueSide, fromColleague] = pair("file:f5");
    dialed.byPeer = { sender: fromSender, colleague: fromColleague };
    const got = fetchFile("c5", "sender", a, () => undefined);
    await giveWhenDialled(senderSide, "not-here"); // the sender's device: gone
    await vi.waitFor(() => expect(dial).toHaveBeenCalledTimes(2));
    await give(colleagueSide as unknown as RTCDataChannel, "c1");
    expect(new Uint8Array(await (await got).arrayBuffer())).toEqual(data);
    expect(vi.mocked(dial).mock.calls.map((c) => c[1])).toEqual(["sender", "colleague"]);
  });
});
