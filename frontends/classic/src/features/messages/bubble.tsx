"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One message as the thread draws it, messenger-style: a bubble on the wallpaper (messages.css), its
// files inside, and its time — with ✓ sent / ✓✓ seen on mine — tucked into its bottom corner. A burst's
// bubbles join; the last one has a tail.

import { Check, CheckCheck, Clock } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { formatMoment, formatTime } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { Face } from "@/shared/messages-shell";
import { Attachments } from "./attachments";
import type { Item } from "./order";

interface Props {
  m: Item;
  conversation: string;
  mine: boolean;
  /** The first and the last of a burst from one sender. */
  first: boolean;
  last: boolean;
  /** A group: the sender's name in the first bubble, their face by the last. */
  group: boolean;
  /** Who typed a reply made as the organisation (shown to the citizen). */
  staff?: string;
  /** The other side has read up to here (seen_at): ✓✓. */
  seen: boolean;
  onRetry: (m: Item) => void;
}

/** The tail on a burst's last bubble, in the bubble's own colour (text-*). */
function Tail({ mine }: { mine: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 11 20"
      className={cn(
        "absolute bottom-0 h-5 w-[11px]",
        mine ? "-end-[9px] text-(--nx-mine)" : "-start-[9px] -scale-x-100 text-(--nx-theirs)",
      )}
    >
      <path fill="currentColor" d="M0 0v20h11C5 20 1 16 0 9z" />
    </svg>
  );
}

export function Bubble({ m, conversation, mine, first, last, group, staff, seen, onRetry }: Props) {
  const { t } = useI18n();
  const name = first && !mine ? (group ? m.sender_name : staff) : "";
  const mark = m.failed ? null : m.pending ? (
    <Clock className="size-3" aria-label={t("messages.view.sending")} />
  ) : !mine ? null : seen ? (
    <CheckCheck className="size-3.5" aria-label={t("messages.view.seen")} />
  ) : (
    <Check className="size-3.5" aria-label={t("messages.view.sent")} />
  );
  return (
    <div className={cn("flex flex-col", mine ? "items-end" : "items-start", first ? "mt-2" : "mt-[3px]")}>
      <div className={cn("flex max-w-[min(75%,560px)] items-end gap-2", mine && "flex-row-reverse")}>
        {group && !mine ? last ? <Face name={m.sender_name} size={34} /> : <span aria-hidden className="w-[34px] flex-none" /> : null}
        <div
          title={formatMoment(m.created_at)}
          className={cn(
            "relative min-w-[64px] px-3 pt-1.5 pb-1.5 text-[15px] leading-[1.35] break-words whitespace-pre-wrap text-foreground",
            "shadow-[0_1px_1.5px_rgba(16,24,40,0.13)]",
            mine ? "bg-(--nx-mine)" : "bg-(--nx-theirs)",
            "rounded-[17px]",
            !first && (mine ? "rounded-tr-[6px]" : "rounded-tl-[6px]"),
            last ? (mine ? "rounded-br-none" : "rounded-bl-none") : mine ? "rounded-br-[6px]" : "rounded-bl-[6px]",
            m.pending && "opacity-70",
          )}
        >
          {last ? <Tail mine={mine} /> : null}
          {name ? <span className="mb-0.5 block truncate text-[13px] font-semibold text-accent">{name}</span> : null}
          <Attachments m={m} conversation={conversation} mine={mine} />
          {m.body ? <span>{m.body}</span> : null}
          {/* Room for the time on the last line, then the time itself in the corner (as a messenger does). */}
          <span aria-hidden className={cn("inline-block h-3", mark ? "w-[66px]" : "w-[44px]")} />
          <span
            className={cn(
              "absolute end-2.5 bottom-1 flex items-center gap-0.5 text-[11px] leading-none tabular-nums",
              mine ? "text-accent-subtle-foreground/80" : "text-subtle",
            )}
          >
            {formatTime(m.created_at)}
            {mark}
          </span>
        </div>
      </div>
      {m.failed ? (
        <span className="mt-1 flex items-center gap-1 px-1 text-xs text-danger">
          {m.failed}
          <button type="button" className="font-semibold underline" onClick={() => onRetry(m)}>
            {t("messages.action.retry")}
          </button>
        </span>
      ) : null}
    </div>
  );
}

/** A day's mark in the middle of the thread: «Өнөөдөр», «Өчигдөр», or the date. */
export function DayPill({ at, label }: { at: string; label: string }) {
  return (
    <div className="sticky top-1 z-[1] my-2 flex justify-center">
      <span
        title={at}
        className="rounded-full bg-background/80 px-3 py-[3px] text-[13px] font-medium text-foreground shadow-sm backdrop-blur"
      >
        {label}
      </span>
    </div>
  );
}
