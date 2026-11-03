"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import { Maximize2, Minimize2, Share, X } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { renderMarkdown, withoutTitle } from "@/features/received/markdown";
import "@/features/received/received.css";

const WIDTH = { min: 320, start: 560 };
const WIDTH_KEY = "gerege_work_canvas_width";

export interface CanvasDoc {
  title: string;
  body: string;
}

/**
 * The task page split in two, as the Claude app does: the conversation, and
 * beside it the panel an answer opens in — its title, «Хуваалцах», widen,
 * close — with the edge between them to drag.
 */
export function WorkSplit({
  doc,
  onClose,
  onShare,
  shared,
  children,
}: {
  doc: CanvasDoc | null;
  onClose: () => void;
  /** Keeps it as a page open to its link, and copies the link. */
  onShare: () => void;
  shared: boolean;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const [width, setWidth] = useState(WIDTH.start);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const saved = Number(localStorage.getItem(WIDTH_KEY));
    if (saved >= WIDTH.min) setWidth(saved);
  }, []);
  const startResize = (event: React.PointerEvent) => {
    event.preventDefault();
    const right = window.innerWidth;
    const move = (e: PointerEvent) => {
      const next = Math.max(WIDTH.min, Math.min(right - 360, right - e.clientX));
      setWidth(next);
      localStorage.setItem(WIDTH_KEY, String(Math.round(next)));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      document.body.style.cursor = "";
    };
    document.body.style.cursor = "col-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };
  const icon =
    "grid size-8 place-items-center rounded-[8px] text-muted outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4";

  return (
    // Out to the work area's edges, so each side scrolls on its own.
    <div className="-mx-4 -mb-14 flex h-[calc(100%+3.5rem)] min-h-0 sm:-mx-8">
      <div className={cn("min-w-0 flex-1 overflow-y-auto px-4 sm:px-8", doc && wide && "hidden")}>{children}</div>
      {doc && (
        <>
          {!wide && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={t("work.canvas.resize")}
              onPointerDown={startResize}
              className="w-[6px] shrink-0 cursor-col-resize border-s border-line hover:bg-accent/30 max-md:hidden"
            />
          )}
          <aside
            aria-label={doc.title}
            style={wide ? undefined : { width }}
            className={cn("flex min-w-0 flex-col bg-surface max-md:fixed max-md:inset-0 max-md:z-40", wide && "flex-1")}
          >
            <header className="flex h-12 shrink-0 items-center gap-1 border-b border-line px-3">
              <h2 className="m-0 min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{doc.title}</h2>
              <button
                type="button"
                onClick={onShare}
                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] font-semibold text-foreground hover:bg-background-muted [&_svg]:size-4"
              >
                <Share aria-hidden />
                {shared ? t("work.common.copied") : t("work.canvas.share")}
              </button>
              <button
                type="button"
                onClick={() => setWide((w) => !w)}
                aria-label={t(wide ? "work.canvas.narrow" : "work.canvas.widen")}
                className={icon}
              >
                {wide ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
              </button>
              <button type="button" onClick={onClose} aria-label={t("work.settings.close")} className={icon}>
                <X aria-hidden />
              </button>
            </header>
            <div
              className="received-md min-h-0 flex-1 overflow-y-auto px-6 py-5"
              // renderMarkdown escapes HTML and keeps only safe links (features/received/markdown.ts).
              dangerouslySetInnerHTML={{ __html: renderMarkdown(withoutTitle(doc.body, doc.title)) }}
            />
          </aside>
        </>
      )}
    </div>
  );
}
