"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One conversation in the messenger's list: the face, the name and when, the last message and what is
// unread. The open one is the accent, white on it, as a messenger marks it.

import type { ReactNode } from "react";
import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { Face, shortWhen } from "@/shared/messages-shell";
import type { Conversation } from "./api";

interface Props {
  c: Conversation;
  name: string;
  on: boolean;
  me: string | undefined;
  /** What kind of conversation it is, small under the preview (ConversationMarks). */
  tag: ReactNode;
  onPick: () => void;
}

export function ConversationRow({ c, name, on, me, tag, onPick }: Props) {
  const { t } = useI18n();
  const unread = on ? 0 : c.unread;
  const last = c.last_message;
  const who = last
    ? last.sender_id && last.sender_id === me
      ? `${t("messages.view.you")}: `
      : last.sender_name
        ? `${last.sender_name}: `
        : ""
    : "";
  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={on || undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start text-foreground outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring",
        on && "bg-accent text-on-accent hover:bg-accent",
      )}
    >
      <Face name={name} size={48} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <b className={cn("min-w-0 flex-1 truncate text-[16px]", unread ? "font-bold" : "font-medium")}>{name}</b>
          <span className={cn("flex-none text-[13px]", on ? "opacity-80" : unread ? "font-semibold text-accent" : "text-subtle")}>
            {shortWhen(last?.created_at ?? c.last_message_at)}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[14px]",
              on ? "opacity-85" : unread ? "font-semibold text-foreground" : "text-subtle",
            )}
          >
            {last ? `${who}${last.body || t("messages.attach.file")}` : ""}
          </span>
          {unread ? (
            <span
              aria-label={`${t("messages.state.unread")}: ${unread}`}
              className="grid h-5 min-w-5 flex-none place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-on-accent"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </span>
        {tag}
      </span>
    </button>
  );
}
