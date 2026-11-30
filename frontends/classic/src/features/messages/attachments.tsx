"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A message's files on screen (files.ts): attaching from the composer, and each file's card — its
// preview, name and size, and «Татах», which fetches it from the sender's device.

import { useEffect, useRef, useState } from "react";
import { Download, File as FileIcon, Loader2, Paperclip } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import type { Attachment, Message } from "./api";
import { FileGone, describe, fetchFile, held, keep, relayLater, serveFiles } from "./files";
import { useICEProbe } from "./ice";

const MAX_FILES = 10;

/** The messenger's P2P while it is open: the day's network probe, and giving the files this device holds. */
export function useP2P(): void {
  useICEProbe();
  useEffect(() => serveFiles(), []);
}

export function sizeOf(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  let n = bytes;
  let u = 0;
  while (n >= 1024 && u < units.length - 1) {
    n /= 1024;
    u++;
  }
  return `${n < 10 && u ? n.toFixed(1) : Math.round(n)} ${units[u]}`;
}

/** The composer's paperclip: reads the picked files, keeps them on this device, hands their descriptions on. */
export function AttachButton({ conversation, onReady }: { conversation: string; onReady: (a: Attachment[]) => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (files: File[]) => {
    setBusy(true);
    try {
      const out: Attachment[] = [];
      for (const f of files.slice(0, MAX_FILES)) {
        const a = await describe(f);
        await keep(conversation, a.id, f);
        relayLater(conversation, a, f);
        out.push(a);
      }
      if (out.length) onReady(out);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <>
      <input ref={input} type="file" multiple hidden onChange={(e) => void pick(Array.from(e.target.files ?? []))} />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        aria-label={t("messages.attach.add")}
        title={t("messages.attach.add")}
        className="grid size-11 flex-none place-items-center rounded-full bg-background text-subtle shadow-sm outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
      >
        {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Paperclip className="size-5" aria-hidden />}
      </button>
    </>
  );
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Card({ a, conversation, peer, mine }: { a: Attachment; conversation: string; peer?: string; mine: boolean }) {
  const { t } = useI18n();
  const [got, setGot] = useState<number | null>(null);
  const [failure, setFailure] = useState("");
  const get = async () => {
    setFailure("");
    try {
      const local = await held(conversation, a.id);
      if (local) return save(local, a.name);
      if (!peer) throw new FileGone("no peer");
      setGot(0);
      save(await fetchFile(conversation, peer, a, setGot), a.name);
    } catch (e) {
      setFailure(t(e instanceof FileGone ? "messages.attach.gone" : "messages.attach.offline"));
    } finally {
      setGot(null);
    }
  };
  const thumb = a.thumb?.startsWith("data:image/webp;base64,") ? a.thumb : undefined;
  return (
    <div className="flex max-w-72 items-center gap-3 py-1">
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element -- a data: URL the server checked, not a remote image
        <img src={thumb} alt="" className="size-12 flex-none rounded-lg object-cover" />
      ) : (
        <span className="grid size-12 flex-none place-items-center rounded-full bg-accent text-on-accent">
          <FileIcon className="size-5" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-sm font-medium text-foreground">{a.name}</p>
        <p className={cn("m-0 text-xs", failure ? "text-danger" : "text-subtle")}>
          {failure || (got !== null ? `${sizeOf(got)} / ${sizeOf(a.size)}` : sizeOf(a.size))}
        </p>
      </div>
      <button
        type="button"
        disabled={got !== null}
        onClick={() => void get()}
        aria-label={t(mine ? "messages.attach.save" : "messages.attach.download")}
        title={t(mine ? "messages.attach.save" : "messages.attach.download")}
        className="grid size-9 flex-none place-items-center rounded-full text-accent outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
      >
        {got !== null ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

/** A message's files, under its text. */
export function Attachments({ m, conversation, mine }: { m: Message; conversation: string; mine: boolean }) {
  if (!m.attachments?.length) return null;
  return (
    <div className="mb-1 flex flex-col gap-1">
      {m.attachments.map((a) => (
        <Card key={a.id} a={a} conversation={conversation} peer={m.sender_peer} mine={mine} />
      ))}
    </div>
  );
}
