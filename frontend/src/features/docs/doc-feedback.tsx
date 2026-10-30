"use client";

import { useState } from "react";
import { Bug, Check, PenLine, ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@gerege-systems/ui";

const REASONS = [
  ["Ойлгомжгүй", "Unclear"],
  ["Хуучирсан", "Out of date"],
  ["Жишээ дутуу", "Needs an example"],
  ["Алдаатай", "Has an error"],
];

/**
 * «Энэ хуудас тус болсон уу?». There is nowhere to keep the answers, so a «yes»
 * only thanks the reader, and a «no» becomes what it can act on: a GitHub issue
 * about this page, with the reason and the note filled in.
 */
export default function DocFeedback({
  english,
  title,
  path,
  issues,
  edit,
}: {
  english: boolean;
  title: string;
  path: string;
  issues: string;
  edit: string;
}) {
  const [state, setState] = useState<"ask" | "yes" | "no">("ask");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const pick = (pair: string[]) => (english ? pair[1] : pair[0]);
  const report = () => {
    const body = `${english ? "Page" : "Хуудас"}: ${path}\n${reason ? `${english ? "Reason" : "Шалтгаан"}: ${reason}\n` : ""}${note ? `\n${note}\n` : ""}`;
    window.open(
      `${issues}?title=${encodeURIComponent(`docs: ${title}${reason ? ` — ${reason}` : ""}`)}&body=${encodeURIComponent(body)}`,
      "_blank",
      "noopener,noreferrer",
    );
    setState("yes");
  };
  const button =
    "inline-flex h-[38px] items-center gap-[7px] rounded-[11px] border border-line bg-card px-3.5 text-[13.5px] font-bold text-foreground-muted hover:border-accent/30 hover:bg-accent-soft/50 hover:text-accent";
  return (
    <div className="mt-12 overflow-hidden rounded-[18px] border border-line bg-background-subtle">
      <div className="flex flex-wrap items-center justify-between gap-3.5 px-[18px] py-4">
        {state === "ask" && (
          <>
            <span>
              <b className="block text-[15px] font-extrabold">{english ? "Was this page helpful?" : "Энэ хуудас тус болсон уу?"}</b>
              <small className="mt-0.5 block text-[13px] font-semibold text-subtle">
                {english ? "Your answer helps improve the docs." : "Таны хариу баримтыг сайжруулахад тусална."}
              </small>
            </span>
            <span className="flex gap-2">
              <button type="button" className={button} onClick={() => setState("yes")}>
                <ThumbsUp className="size-4" aria-hidden />
                {english ? "Yes" : "Тийм"}
              </button>
              <button type="button" className={button} onClick={() => setState("no")}>
                <ThumbsDown className="size-4" aria-hidden />
                {english ? "No" : "Үгүй"}
              </button>
            </span>
          </>
        )}
        {state === "yes" && (
          <>
            <span className="flex items-center gap-3" role="status">
              <i className="tone-teal grid size-[34px] place-items-center rounded-full bg-[var(--tone-fg)] text-white">
                <Check className="size-4" aria-hidden />
              </i>
              <span>
                <b className="tone-teal block text-[15px] font-extrabold text-[var(--tone-ink)]">{english ? "Thank you!" : "Баярлалаа!"}</b>
                <small className="text-[13px] font-semibold text-subtle">
                  {english ? "Your answer is noted." : "Хариуг тань хүлээн авлаа."}
                </small>
              </span>
            </span>
            <button
              type="button"
              className="text-[13px] font-bold text-subtle hover:text-foreground"
              onClick={() => {
                setState("ask");
                setReason("");
                setNote("");
              }}
            >
              {english ? "Undo" : "Буцаах"}
            </button>
          </>
        )}
        {state === "no" && (
          <div className="w-full">
            <b className="text-[15px] font-extrabold">{english ? "What was missing?" : "Юу дутуу байсан бэ?"}</b>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {REASONS.map((pair) => (
                <button
                  key={pair[0]}
                  type="button"
                  aria-pressed={reason === pick(pair)}
                  onClick={() => setReason(reason === pick(pair) ? "" : pick(pair))}
                  className={cn(
                    "rounded-full border px-3 py-[5px] text-[13px] font-bold",
                    reason === pick(pair)
                      ? "border-accent/30 bg-accent-soft text-accent"
                      : "border-line bg-card text-foreground-muted hover:border-accent/30 hover:text-accent",
                  )}
                >
                  {pick(pair)}
                </button>
              ))}
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={english ? "A note (optional)" : "Нэмэлт тайлбар (заавал биш)"}
                aria-label={english ? "Note" : "Тайлбар"}
                className="h-[38px] min-w-0 flex-1 rounded-[11px] border border-line bg-card px-3 text-sm outline-none focus:border-accent/40 focus:ring-4 focus:ring-accent/10"
              />
              <button
                type="button"
                onClick={report}
                className="inline-flex h-[38px] items-center rounded-[11px] bg-accent px-3.5 text-[13.5px] font-bold text-on-accent hover:bg-accent-hover"
              >
                {english ? "Report on GitHub" : "GitHub-д илгээх"}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="flex gap-[18px] border-t border-line bg-card px-[18px] py-[11px]">
        <a
          href={`${issues}?title=${encodeURIComponent(`docs: ${title}`)}&body=${encodeURIComponent(path)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[13px] font-bold text-subtle no-underline hover:text-accent"
        >
          <Bug className="size-3.5" aria-hidden />
          {english ? "Report a problem" : "Алдаа мэдээлэх"}
        </a>
        <a
          href={edit}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[13px] font-bold text-subtle no-underline hover:text-accent"
        >
          <PenLine className="size-3.5" aria-hidden />
          {english ? "Edit on GitHub" : "GitHub дээр засах"}
        </a>
      </div>
    </div>
  );
}
