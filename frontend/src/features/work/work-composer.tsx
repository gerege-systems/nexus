"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useRef, useState } from "react";
import { ArrowUp, Mic, Sparkles, Square, X } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";

export type Audio = { mime: string; data: string };
/** A skill handed with the task: its instructions go before the words. */
export type ComposerSkill = { id: string; name: string; instructions: string };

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
 * The task box of «Work» (/work): what the
 * person wants done, typed or spoken, and the button that hands it over.
 * While a task runs the box stays — what is typed then is queued as the next
 * instruction, and the round button stops nothing: the request is one call.
 * A «/» at the start lists the person's skills; the one picked rides along.
 */
export function WorkComposer({
  busy,
  onSend,
  onVoiceDenied,
  placeholder,
  footer,
  autoFocus,
  skills = [],
  initial = "",
}: {
  busy: boolean;
  onSend: (text: string, audio?: Audio, skill?: ComposerSkill) => void;
  onVoiceDenied: () => void;
  placeholder: string;
  footer?: React.ReactNode;
  autoFocus?: boolean;
  /** The person's skills that are on, offered after «/». */
  skills?: ComposerSkill[];
  /** Words already in the box (/work?ask=…): a request or a page handed over to finish. */
  initial?: string;
}) {
  const { t } = useI18n();
  const [text, setText] = useState(initial);
  const [recording, setRecording] = useState(false);
  const [skill, setSkill] = useState<ComposerSkill | undefined>();
  const [cursor, setCursor] = useState(0);
  // «/word» at the very start: the skills whose name has the word.
  const slash = /^\/(\S*)$/.exec(text);
  const offered = slash ? skills.filter((item) => item.name.toLowerCase().includes(slash[1].toLowerCase())).slice(0, 6) : [];
  const pick = (item: ComposerSkill) => {
    setSkill(item);
    setText("");
    setCursor(0);
  };
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const send = () => {
    const value = text.trim();
    if (!value || busy) return;
    onSend(value, undefined, skill);
    setText("");
    setSkill(undefined);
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
        onSend("", { mime: rec.mimeType.split(";")[0], data: await toBase64(blob) }, skill);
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
      className="relative flex flex-col rounded-[20px] border border-line bg-surface shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label htmlFor="work-task" className="sr-only">
        {t("home.work.task_label")}
      </label>
      {offered.length > 0 && (
        <ul
          id="work-skills"
          role="listbox"
          aria-label={t("work.composer.skills")}
          className="absolute inset-x-2 bottom-full z-10 m-0 mb-2 list-none rounded-[14px] border border-line bg-surface p-1.5 shadow-lg"
        >
          {offered.map((item, index) => (
            <li
              key={item.id}
              role="option"
              aria-selected={index === cursor}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(item);
              }}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm text-foreground",
                index === cursor ? "bg-background-muted" : "hover:bg-background-muted",
              )}
            >
              <Sparkles aria-hidden className="size-4 shrink-0 text-accent" />
              <span className="font-semibold">{item.name}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-subtle">{item.instructions}</span>
            </li>
          ))}
        </ul>
      )}
      {skill && (
        <span className="mx-3.5 mt-3 inline-flex items-center gap-1.5 self-start rounded-full bg-accent-soft py-1 ps-3 pe-1 text-[13px] font-semibold text-accent">
          <Sparkles aria-hidden className="size-3.5" />
          {skill.name}
          <button
            type="button"
            aria-label={t("work.composer.remove_skill")}
            onClick={() => setSkill(undefined)}
            className="grid size-5 place-items-center rounded-full outline-none hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X aria-hidden className="size-3" />
          </button>
        </span>
      )}
      <textarea
        id="work-task"
        role={offered.length ? "combobox" : undefined}
        aria-expanded={offered.length ? true : undefined}
        aria-controls={offered.length ? "work-skills" : undefined}
        rows={2}
        value={text}
        autoFocus={autoFocus}
        onChange={(event) => {
          setText(event.target.value);
          setCursor(0);
        }}
        onKeyDown={(event) => {
          if (offered.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            setCursor((at) => (at + (event.key === "ArrowDown" ? 1 : offered.length - 1)) % offered.length);
            return;
          }
          if (offered.length && (event.key === "Enter" || event.key === "Tab") && !event.nativeEvent.isComposing) {
            event.preventDefault();
            pick(offered[Math.min(cursor, offered.length - 1)]);
            return;
          }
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
