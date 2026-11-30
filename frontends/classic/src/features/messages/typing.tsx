"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «бичиж байна…»: the composer tells the other parties while somebody types (POST …/typing, at most every
// SAY_MS), and the thread shows who for SHOW_MS after the last word of it. Nothing is kept anywhere.

import { useEffect, useRef, useState } from "react";
import { onLiveData } from "@/shared/live";
import { useI18n } from "@/shared/i18n";
import { messagesApi, type Message } from "./api";

const SAY_MS = 3000;
const SHOW_MS = 5000;

/** Who is typing in `conversation` (a name the messages give their peer, or "" when unknown), and the composer's hook. */
export function useTyping(conversation: string, items: Message[]): { typing: string | null; typed: () => void } {
  const [typing, setTyping] = useState<string | null>(null);
  const said = useRef(0);
  const names = useRef(new Map<string, string>());
  for (const m of items) if (m.sender_peer && m.sender_name) names.current.set(m.sender_peer, m.sender_name);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = onLiveData("typing", (s) => {
      if (s.c !== conversation) return;
      setTyping(names.current.get(s.from) ?? "");
      clearTimeout(timer);
      timer = setTimeout(() => setTyping(null), SHOW_MS);
    });
    return () => {
      stop();
      clearTimeout(timer);
      setTyping(null);
    };
  }, [conversation]);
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
    <p aria-live="polite" className="m-0 px-1 pt-1 text-xs text-subtle">
      {who ? `${who} · ` : ""}
      {t("messages.view.typing")}
    </p>
  );
}
