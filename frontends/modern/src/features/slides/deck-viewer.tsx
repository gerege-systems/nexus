"use client";

/**
 * A deck on screen: one 1920×1080 slide scaled to the window, ← → / Space /
 * PgUp PgDn / Home End to move, F for full screen, a swipe on a phone. The
 * address keeps the slide (#3) so a link opens where it was sent from.
 * «PDF» prints: the print sheet lays every slide on its own 16:9 page.
 */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileDown, Maximize, Minimize, Printer } from "lucide-react";
import SlideView from "./slide-view";
import { downloadPptx } from "./to-pptx";
import { UI, slidesHref } from "./decks";
import type { Deck } from "./types";
import "./slides.css";
import "./tones.css";
import "./deck.css";

/** The 0/1 texture behind every slide — seeded, so the server and the browser draw the same. */
const BINARY = (() => {
  let seed = 7;
  const bit = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) >> 16) & 1;
  return Array.from({ length: 27 }, () => Array.from({ length: 64 }, bit).join("")).join("\n");
})();

export default function DeckViewer({ deck, english = false }: { deck: Deck; english?: boolean }) {
  const t = UI[english ? "en" : "mn"];
  const total = deck.slides.length;
  const [cur, setCur] = useState(0);
  const [scale, setScale] = useState(0);
  const [full, setFull] = useState(false);
  const [building, setBuilding] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);

  const go = useCallback(
    (n: number) => {
      const next = Math.max(0, Math.min(total - 1, n));
      setCur(next);
      history.replaceState(null, "", `#${next + 1}`);
    },
    [total],
  );

  // Open on the slide the address names, and follow it when a link changes it.
  useEffect(() => {
    const read = () => {
      const n = parseInt(location.hash.slice(1), 10);
      if (n >= 1 && n <= total) setCur(n - 1);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [total]);

  // Fit the stage to the window.
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) go(cur + 1);
      else if (["ArrowLeft", "PageUp"].includes(e.key)) go(cur - 1);
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(total - 1);
      else if (e.key === "f" || e.key === "F") toggleFull();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cur, go, total, toggleFull]);

  return (
    <div
      ref={root}
      className="sl-deck"
      data-deck={deck.slug}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1));
      }}
    >
      <Link href={slidesHref(english)} className="sl-ctl sl-back">
        ‹ {t.gallery}
      </Link>
      <div className="sl-actions">
        <Link href={`${slidesHref(!english, deck.slug)}#${cur + 1}`} className="sl-ctl" hrefLang={english ? "mn" : "en"}>
          {english ? "MN" : "EN"}
        </Link>
        <button
          type="button"
          className="sl-ctl"
          disabled={building}
          onClick={async () => {
            setBuilding(true);
            try {
              await downloadPptx(deck, root.current!, english);
            } finally {
              setBuilding(false);
            }
          }}
        >
          <FileDown size={16} aria-hidden />
          {building ? t.building : "PPTX"}
        </button>
        <button type="button" className="sl-ctl" onClick={() => window.print()}>
          <Printer size={16} aria-hidden />
          PDF
        </button>
        <button type="button" className="sl-ctl" onClick={toggleFull} aria-label={full ? t.exitFull : t.full}>
          {full ? <Minimize size={16} aria-hidden /> : <Maximize size={16} aria-hidden />}
          {full ? t.exit : t.full}
        </button>
      </div>
      <div className="sl-stage" style={{ transform: `translate(-50%, -50%) scale(${scale})`, visibility: scale ? undefined : "hidden" }}>
        <div className="sl-binary" aria-hidden>
          {BINARY}
        </div>
        {deck.slides.map((slide, i) => (
          <div key={i} className="sl-frame" data-state={i === cur ? "on" : i < cur ? "past" : "next"} aria-hidden={i !== cur}>
            <SlideView slide={slide} index={i} total={total} deckTitle={deck.title} active={i === cur} english={english} />
          </div>
        ))}
      </div>
      <button type="button" className="sl-ctl sl-prev" onClick={() => go(cur - 1)} disabled={cur === 0} aria-label={t.prev}>
        <ChevronLeft aria-hidden />
      </button>
      <button type="button" className="sl-ctl sl-next" onClick={() => go(cur + 1)} disabled={cur === total - 1} aria-label={t.next}>
        <ChevronRight aria-hidden />
      </button>
      <p className="sl-ctl sl-count" aria-live="polite">
        {cur + 1} / {total}
      </p>
      <div className="sl-progress" aria-hidden>
        <span style={{ width: `${((cur + 1) / total) * 100}%` }} />
      </div>
    </div>
  );
}
