"use client";

import { useEffect, useState } from "react";
import { cn } from "@gerege-systems/ui";

import type { DocHeading } from "@/features/docs/docs";

/**
 * «Энэ хуудсанд»: the page's sections (subsections indented), the one being
 * read marked, then how far through the page the reader is, which file it is
 * and where to edit it — and a way back up.
 */
export default function DocToc({
  headings,
  tone,
  english,
  info,
}: {
  headings: (DocHeading & { tone?: string })[];
  tone: string;
  english: boolean;
  info: { minutes: number | null; src: string; edit: string };
}) {
  const [active, setActive] = useState(headings[0]?.id);
  const [read, setRead] = useState(0);

  // The section being read is the last heading that has passed under the bar.
  useEffect(() => {
    const area = document.querySelector("[data-work-area]");
    if (!area) return;
    const onScroll = () => {
      const room = area.scrollHeight - area.clientHeight;
      setRead(room > 0 ? Math.min(100, Math.round((area.scrollTop / room) * 100)) : 100);
      let current = headings[0]?.id;
      for (const heading of headings) {
        const node = document.getElementById(heading.id);
        if (node && node.getBoundingClientRect().top < 140) current = heading.id;
      }
      setActive(current);
    };
    onScroll();
    area.addEventListener("scroll", onScroll, { passive: true });
    return () => area.removeEventListener("scroll", onScroll);
  }, [headings]);

  return (
    <aside aria-label={english ? "On this page" : "Энэ хуудсанд"} className="pt-8 pe-5 ps-2 max-xl:hidden">
      <div className="sticky top-8">
        {headings.length > 0 && (
          <>
            <p className="mb-2.5 text-[11px] font-extrabold tracking-[0.08em] text-subtle uppercase">
              {english ? "On this page" : "Энэ хуудсанд"}
            </p>
            <ol className="m-0 max-h-[52dvh] list-none overflow-y-auto border-s-2 border-line p-0">
              {headings.map((heading) => {
                const on = heading.id === active;
                return (
                  <li key={heading.id} className={heading.tone ?? tone}>
                    <a
                      href={`#${heading.id}`}
                      aria-current={on ? "location" : undefined}
                      className={cn(
                        "-ms-0.5 flex items-center gap-2 border-s-2 py-1.5 leading-[1.35] no-underline",
                        heading.depth === 3 ? "ps-7 text-[12.5px]" : "ps-3.5 text-[13.5px]",
                        on
                          ? "border-accent font-extrabold text-accent"
                          : "border-transparent font-semibold text-foreground-muted hover:text-foreground",
                      )}
                    >
                      {heading.depth === 2 && (
                        <i aria-hidden className="size-[7px] shrink-0 rounded-[2px] bg-[var(--tone-fg)] opacity-70" />
                      )}
                      <span className="truncate">{heading.text}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </>
        )}
        <div className="mt-[22px] flex flex-col gap-2 rounded-[14px] border border-line p-3.5 text-[12.5px] font-semibold text-foreground-muted">
          <div className="flex justify-between gap-2">
            <span>{english ? "Read" : "Уншсан"}</span>
            <b className="text-foreground tabular-nums">{read}%</b>
          </div>
          {info.minutes && (
            <div className="flex justify-between gap-2">
              <span>{english ? "Reading time" : "Унших"}</span>
              <b className="text-foreground">
                {info.minutes} {english ? "min" : "мин"}
              </b>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span>{english ? "Source" : "Эх файл"}</span>
            <b className="truncate font-mono text-[11px] text-foreground">{info.src.split("/").pop()}</b>
          </div>
          <a href={info.edit} target="_blank" rel="noopener noreferrer" className="font-extrabold text-accent no-underline hover:underline">
            {english ? "Edit on GitHub →" : "GitHub дээр засах →"}
          </a>
        </div>
        <button
          type="button"
          onClick={() => document.querySelector("[data-work-area]")?.scrollTo({ top: 0, behavior: "smooth" })}
          className="mt-3.5 text-[13px] font-bold text-subtle hover:text-foreground"
        >
          ↑ {english ? "Back to top" : "Дээш буцах"}
        </button>
      </div>
    </aside>
  );
}
