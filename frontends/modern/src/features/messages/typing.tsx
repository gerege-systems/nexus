"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «бичиж байна…»: the composer tells the other parties while somebody types (POST …/typing, at most every
// SAY_MS), and the thread shows who for SHOW_MS after the last word of it. Nothing is kept anywhere.

import { useEffect, useMemo, useRef, useState } from "react";
import { onLiveData } from "@/shared/live";
import { useI18n } from "@/shared/i18n";
import { messagesApi, type Message } from "./api";

const SAY_MS = 3000;
const SHOW_MS = 5000;

/** Who is typing in `conversation` (a name the messages give their peer, or "" when unknown), and the composer's hook. */
export function useTyping(conversation: string, items: Message[]): { typing: string | null; typed: () => void } {
  // The peer who is typing; their name comes from the messages, read when shown.
  const [from, setFrom] = useState<string | null>(null);
  const said = useRef(0);
  const names = useMemo(() => new Map(items.filter((m) => m.sender_peer).map((m) => [m.sender_peer!, m.sender_name])), [items]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = onLiveData("typing", (s) => {
      if (s.c !== conversation) return;
      setFrom(s.from);
      clearTimeout(timer);
      timer = setTimeout(() => setFrom(null), SHOW_MS);
    });
    return () => {
      stop();
      clearTimeout(timer);
      setFrom(null);
    };
  }, [conversation]);
  const typing = from === null ? null : (names.get(from) ?? "");
  const typed = () => {
    const now = Date.now();
    if (now - said.current < SAY_MS) return;
    said.current = now;
    void messagesApi.typing(conversation).catch(() => undefined);
  };
  return { typing, typed };
}

/** The line under the thread while somebody types. */
export function TypingLine({ who }: { who: string | null }) {
  const { t } = useI18n();
  if (who === null) return null;
  return (
    <p
      aria-live="polite"
      className="m-0 mt-2 self-start rounded-full bg-background/85 px-3 py-1 text-xs text-accent shadow-sm backdrop-blur"
    >
      {who ? `${who} · ` : ""}
      {t("messages.view.typing")}
    </p>
  );
}
