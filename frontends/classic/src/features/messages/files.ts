/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Phase 2 of the P2P messenger (docs/MESSAGES_P2P.md): a message's file stays on the sender's device
// (the browser's private file system, OPFS) and goes to the other side over a WebRTC data channel
// (peer.ts) when they ask for it. The server keeps what the file is, never its bytes.
//
// A transfer is one channel labelled "file:<attachment id>": the holder answers {"size": n} and then
// the file in CHUNK-sized binary messages, or {"error": "gone"}. The receiver checks the root — sha256
// over the sha256 of every chunk — before it keeps or shows anything.
//
// Phase 3, the temporary relay: a file nobody fetched from the sender within RELAY_AFTER goes, encrypted
// here chunk by chunk (AES-256-GCM, the attachment's key, the chunk's index as nonce), to our object
// store through a presigned URL; a receiver reads it from there when the sender is away, and the
// object goes once every party has it, or when the bucket's lifecycle says.

import { messagesApi, type Attachment } from "./api";
import { answer, dial } from "./peer";

export const CHUNK = 64 * 1024;
/** Wait while this much is queued on the channel, go on below LOW: the browser's buffer, not the page's. */
const HIGH = 4 * CHUNK * 16;
const LOW = CHUNK * 16;
const THUMB_PX = 160;
const THUMB_MAX = 11_000;
/** How long a sent file waits for someone to fetch it P2P before it goes to the relay. */
export const RELAY_AFTER = 30_000;
/** ponytail: the relay's copy is built in memory; past this, P2P only until uploads stream. */
const RELAY_MAX = 1 << 30;
const TAG = 16;

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

/** The root of a file's chunks: sha256 over the concatenated sha256 of each CHUNK. */
export async function rootOf(chunks: AsyncIterable<ArrayBuffer> | Iterable<ArrayBuffer>): Promise<string> {
  const sums: Uint8Array[] = [];
  for await (const c of chunks) sums.push(new Uint8Array(await crypto.subtle.digest("SHA-256", c)));
  const all = new Uint8Array(sums.length * 32);
  sums.forEach((s, i) => all.set(s, i * 32));
  return hex(await crypto.subtle.digest("SHA-256", all));
}

async function* slices(blob: Blob, from = 0): AsyncGenerator<ArrayBuffer> {
  for (let at = from; at < blob.size; at += CHUNK) yield await blob.slice(at, at + CHUNK).arrayBuffer();
}

/** A small WebP of an image, or nothing when it is not one or will not fit the message. */
async function thumbOf(file: File): Promise<string | undefined> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap === "undefined") return undefined;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, THUMB_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const url = canvas.toDataURL("image/webp", 0.6);
    return url.startsWith("data:image/webp;base64,") && url.length <= THUMB_MAX ? url : undefined;
  } catch {
    return undefined;
  }
}

const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** What the message will say about a file, with the key its relay copy would be sealed with. */
export async function describe(file: File): Promise<Attachment> {
  return {
    id: crypto.randomUUID(),
    name: file.name || "file",
    size: file.size,
    type: file.type || "application/octet-stream",
    root: await rootOf(slices(file)),
    thumb: await thumbOf(file),
    key: b64(crypto.getRandomValues(new Uint8Array(32)).buffer),
  };
}

const keyOf = (a: Attachment) => crypto.subtle.importKey("raw", unb64(a.key ?? ""), "AES-GCM", false, ["encrypt", "decrypt"]);

/** Chunk i's nonce: its index, big-endian, in the last 8 of 12 bytes. Each key seals one file, so none repeats. */
function nonce(i: number): Uint8Array<ArrayBuffer> {
  const iv = new Uint8Array(12);
  new DataView(iv.buffer).setBigUint64(4, BigInt(i));
  return iv;
}

/** The file sealed for the relay: each CHUNK encrypted on its own, so it can be opened as it arrives. */
export async function seal(a: Attachment, blob: Blob): Promise<Blob> {
  const key = await keyOf(a);
  const parts: ArrayBuffer[] = [];
  let i = 0;
  for await (const chunk of slices(blob)) parts.push(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce(i++) }, key, chunk));
  return new Blob(parts);
}

/** The relay's bytes opened back into the file's chunks; a chunk that does not open throws. */
export async function unseal(a: Attachment, sealed: ArrayBuffer): Promise<ArrayBuffer[]> {
  const key = await keyOf(a);
  const out: ArrayBuffer[] = [];
  for (let at = 0, i = 0; at < sealed.byteLength; at += CHUNK + TAG, i++)
    out.push(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce(i) }, key, sealed.slice(at, at + CHUNK + TAG)));
  return out;
}

// Files kept on this device, by conversation and attachment: OPFS where the browser has it (it outlives
// the page), else this page's memory.
const memory = new Map<string, Blob>();

async function folder(conversation: string, create: boolean): Promise<FileSystemDirectoryHandle | null> {
  try {
    const root = await navigator.storage.getDirectory();
    const p2p = await root.getDirectoryHandle("p2p", { create });
    return await p2p.getDirectoryHandle(conversation, { create });
  } catch {
    return null;
  }
}

/** Keeps a file this device sends or has received, to give to the conversation's other parties. */
export async function keep(conversation: string, id: string, blob: Blob): Promise<void> {
  memory.set(`${conversation}/${id}`, blob);
  const dir = await folder(conversation, true);
  if (!dir) return;
  try {
    const writable = await (await dir.getFileHandle(id, { create: true })).createWritable();
    await writable.write(blob);
    await writable.close();
    memory.delete(`${conversation}/${id}`);
  } catch {
    // Memory it is, for as long as the page is open.
  }
}

/** The file this device holds for a conversation's attachment, or null. */
export async function held(conversation: string, id: string): Promise<Blob | null> {
  const inMemory = memory.get(`${conversation}/${id}`);
  if (inMemory) return inMemory;
  const dir = await folder(conversation, false);
  try {
    return dir ? await (await dir.getFileHandle(id)).getFile() : null;
  } catch {
    return null;
  }
}

function drained(channel: RTCDataChannel): Promise<void> {
  if (channel.bufferedAmount <= HIGH) return Promise.resolve();
  return new Promise((resolve) => {
    channel.bufferedAmountLowThreshold = LOW;
    channel.onbufferedamountlow = () => resolve();
  });
}

/** Gives what this device holds to whoever asks over a channel; only the conversation the file was sent in. */
export async function give(channel: RTCDataChannel, conversation: string): Promise<void> {
  const id = channel.label.startsWith("file:") ? channel.label.slice(5) : "";
  await new Promise<void>((r) => (channel.readyState === "open" ? r() : (channel.onopen = () => r())));
  const blob = id ? await held(conversation, id) : null;
  if (!blob) {
    channel.send(JSON.stringify({ error: "gone" }));
    return;
  }
  channel.send(JSON.stringify({ size: blob.size }));
  for await (const chunk of slices(blob)) {
    if (channel.readyState !== "open") return;
    await drained(channel);
    channel.send(chunk);
  }
  given.add(id);
}

/** Attachments this page has handed over P2P, so it need not relay them. */
const given = new Set<string>();

/** Puts a sent file on the relay unless someone fetched it P2P within RELAY_AFTER. Quiet on failure. */
export function relayLater(conversation: string, a: Attachment, blob: Blob, after = RELAY_AFTER): void {
  if (!a.key || blob.size > RELAY_MAX) return;
  setTimeout(() => {
    if (given.has(a.id)) return;
    void (async () => {
      const { url } = await messagesApi.relayPut(conversation, a.id);
      // A presigned link to our object store, not the API: no cookie, no API headers (request() sends both).
      // eslint-disable-next-line no-restricted-globals
      const res = await fetch(url, { method: "PUT", body: await seal(a, blob), credentials: "omit" });
      if (!res.ok) throw new Error(`relay ${res.status}`);
    })().catch(() => undefined);
  }, after);
}

/** The file from the relay, opened and checked, or null when it is not there. */
async function fromRelay(conversation: string, a: Attachment, progress: (bytes: number) => void): Promise<ArrayBuffer[] | null> {
  if (!a.key) return null;
  let url: string;
  try {
    ({ url } = await messagesApi.relayGet(conversation, a.id));
  } catch {
    return null;
  }
  // eslint-disable-next-line no-restricted-globals -- a presigned link to the object store, as relayLater's
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok || !res.body) return null;
  const reader = res.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value as Uint8Array<ArrayBuffer>);
    got += value.byteLength;
    progress(Math.min(a.size, Math.round((got * CHUNK) / (CHUNK + TAG))));
  }
  return unseal(a, await new Blob(parts).arrayBuffer());
}

/** Answers every request for a file this device holds, until the returned function is called. */
export function serveFiles(): () => void {
  return answer((channel, conversation) => {
    channel.binaryType = "arraybuffer";
    void give(channel, conversation).catch(() => channel.close());
  });
}

export class FileGone extends Error {}

/**
 * Fetches an attachment from the peer that holds it, checks it against its root, keeps it on this
 * device and returns it. ponytail: a broken transfer starts again from the first byte; resume from the
 * last good chunk when files grow past what a retry costs.
 */
export async function fetchFile(conversation: string, peer: string, a: Attachment, progress: (bytes: number) => void): Promise<Blob> {
  const have = await held(conversation, a.id);
  if (have) return have;
  const chunks = (await fromRelay(conversation, a, progress)) ?? (await fromHolders(conversation, peer, a, progress));
  if ((await rootOf(chunks)) !== a.root) throw new Error("the file does not match its message");
  const blob = new Blob(chunks, { type: a.type });
  await keep(conversation, a.id, blob);
  // The relay's copy, if there is one, may go once everybody has it.
  void messagesApi.held(conversation, a.id).catch(() => undefined);
  return blob;
}

/**
 * The file over P2P: from its sender, and when the sender is away from whoever else of the conversation
 * holds it (phase 4), each in turn. ponytail: one holder at a time; ranges from several at once when
 * groups grow big enough for one holder's uplink to be the limit.
 */
async function fromHolders(conversation: string, sender: string, a: Attachment, progress: (bytes: number) => void) {
  let away = false;
  let others: string[] | null = null;
  for (let i = 0; ; i++) {
    if (i === 1) others = (await messagesApi.holders(conversation, a.id).catch(() => [])).filter((p) => p !== sender);
    const peer = i === 0 ? sender : others?.[i - 1];
    // Everybody asked: "gone" only when each one said so, else somebody may come back.
    if (!peer) throw away ? new Error("no holder is online") : new FileGone("nobody holds it");
    try {
      return await overP2P(conversation, peer, a, progress, ASK_MS);
    } catch (e) {
      away ||= !(e instanceof FileGone);
    }
  }
}

/** How long to wait for a holder to answer: an online one does in a second or two, and several may be asked in turn. */
const ASK_MS = 10_000;
/** How long a transfer may go without a message before it is given up. */
const STALL_MS = 15_000;

async function overP2P(
  conversation: string,
  peer: string,
  a: Attachment,
  progress: (bytes: number) => void,
  ms?: number,
): Promise<ArrayBuffer[]> {
  const channel = await dial(conversation, peer, `file:${a.id}`, undefined, ms);
  channel.binaryType = "arraybuffer";
  const chunks: ArrayBuffer[] = [];
  let size = -1;
  let got = 0;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  await new Promise<void>((resolve, reject) => {
    // A holder that opened the channel and then says nothing is not giving the file.
    const wait = () => {
      clearTimeout(quiet);
      quiet = setTimeout(() => reject(new Error("the holder went quiet")), STALL_MS);
    };
    wait();
    channel.onmessage = (e: MessageEvent<string | ArrayBuffer>) => {
      wait();
      if (typeof e.data === "string") {
        const head = JSON.parse(e.data) as { size?: number; error?: string };
        if (head.error) reject(new FileGone(head.error));
        else if (head.size !== a.size) reject(new Error("not the file the message names"));
        else size = head.size;
        return;
      }
      if (size < 0) return reject(new Error("data before its size"));
      chunks.push(e.data);
      got += e.data.byteLength;
      progress(got);
      if (got >= size) resolve();
    };
    channel.onclose = () => (got >= size && size >= 0 ? resolve() : reject(new Error("the transfer broke")));
  }).finally(() => {
    clearTimeout(quiet);
    channel.close();
  });
  return chunks;
}
