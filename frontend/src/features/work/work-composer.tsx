"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useRef, useState } from "react";
import { ArrowUp, Mic, Square } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";

export type Audio = { mime: string; data: string };

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.readAsDataURL(blob);
  });
}

const ROUND =
  "flex size-9 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-4";

/**
 * The «Work» home's task box (src/shell/theme `dashboard: "v3"`): what the
 * person wants done, typed or spoken, and the button that hands it over.
 * While a task runs the box stays — what is typed then is queued as the next
 * instruction, and the round button stops nothing: the request is one call.
 */
export function WorkComposer({
  busy,
  onSend,
  onVoiceDenied,
  placeholder,
  footer,
  autoFocus,
}: {
  busy: boolean;
  onSend: (text: string, audio?: Audio) => void;
  onVoiceDenied: () => void;
  placeholder: string;
  footer?: React.ReactNode;
  autoFocus?: boolean;
}) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const send = () => {
    const value = text.trim();
    if (!value || busy) return;
    onSend(value);
    setText("");
  };

  async function toggleRecord() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      rec.onstop = async () => {
        setRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType });
        onSend("", { mime: rec.mimeType.split(";")[0], data: await toBase64(blob) });
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 30000);
    } catch {
      onVoiceDenied();
    }
  }

  return (
    <form
      className="flex flex-col rounded-[20px] border border-line bg-surface shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label htmlFor="work-task" className="sr-only">
        {t("home.work.task_label")}
      </label>
      <textarea
        id="work-task"
        rows={2}
        value={text}
        autoFocus={autoFocus}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          }
        }}
        placeholder={recording ? t("home.work.listening") : placeholder}
        className="min-h-16 resize-none rounded-[20px] border-0 bg-transparent px-[18px] pt-[18px] pb-1.5 text-[15px] text-foreground outline-none placeholder:text-subtle"
      />
      <div className="flex flex-wrap items-center gap-2 px-2.5 pt-2 pb-2.5">
        {footer}
        <span className="ms-auto" />
        {recording && (
          <span className="flex items-center gap-1.5 text-[13px] text-danger" aria-live="polite">
            <span aria-hidden className="size-2 rounded-full bg-danger-solid" />
            {t("home.work.listening")}
          </span>
        )}
        <button
          type="button"
          aria-label={recording ? t("web.action.stop_recording") : t("web.action.record_voice")}
          aria-pressed={recording}
          disabled={busy}
          onClick={() => void toggleRecord()}
          className={cn(ROUND, recording ? "bg-danger-solid text-on-danger" : "text-muted hover:bg-background-muted hover:text-foreground")}
        >
          {recording ? <Square /> : <Mic />}
        </button>
        <button
          type="submit"
          aria-label={t("home.work.send")}
          disabled={busy || !text.trim()}
          className={cn(ROUND, "bg-accent text-on-accent hover:bg-accent-hover")}
        >
          <ArrowUp />
        </button>
      </div>
    </form>
  );
}
