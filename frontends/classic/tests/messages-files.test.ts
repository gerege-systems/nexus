import { beforeEach, describe, expect, it, vi } from "vitest";

const dialed: { channel?: FakeChannel } = {};
vi.mock("@/features/messages/peer", () => ({
  dial: vi.fn(async () => dialed.channel),
  answer: vi.fn(() => () => undefined),
}));

import { CHUNK, FileGone, fetchFile, give, keep, rootOf } from "@/features/messages/files";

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
    await give(giver as unknown as RTCDataChannel, "c1");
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
    await give(giver as unknown as RTCDataChannel, "c1");
    await expect(got).rejects.toThrow("does not match");
  });

  it("says so when the holder no longer has it, or it was sent in another conversation", async () => {
    await keep("c1", "f3", new Blob([bytes(10)]));
    const a = { id: "f3", name: "x", size: 10, type: "text/plain", root: "00".repeat(32) };
    const [giver, taker] = pair("file:f3");
    dialed.channel = taker;
    const got = fetchFile("c4", "peer", a, () => undefined);
    await give(giver as unknown as RTCDataChannel, "other-conversation");
    await expect(got).rejects.toBeInstanceOf(FileGone);
  });
});
