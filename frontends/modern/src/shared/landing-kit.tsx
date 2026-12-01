"use client";

import { useId, type CSSProperties, type ReactNode } from "react";

import { useI18n } from "@/shared/i18n";

/**
 * The few pieces every section of the 2026-10 "detail" design is drawn with.
 *
 * The page's words are written beside the markup in Mongolian and English
 * (`say(mn, en)`) rather than as dictionary keys. There are some four hundred
 * of them, each said once, about the platform itself rather than about a
 * deployment: a key per sentence would add nothing but a second place to look.
 * The other languages read the English, as they do for any key an overlay has
 * not translated yet.
 */
export function useSay() {
  const { locale } = useI18n();
  return (mn: string, en: string) => (locale === "mn" ? mn : en);
}

export type Say = ReturnType<typeof useSay>;

/** A grid's narrowest column (`.lx-grid`). */
export const min = (width: string) => ({ "--min": width }) as CSSProperties;

/** The tones the design colours things in; `blue` is the deployment's accent. */
export type Tone = "blue" | "teal" | "amber" | "violet" | "sky" | "red" | "eid" | "grey";

/**
 * A 24×24 line icon, stroked in the current tone. `d` for a single path (the
 * design's data carries its icons that way), children for anything else.
 */
export function Glyph({ d, children, size = 20, width = 2 }: { d?: string; children?: ReactNode; size?: number; width?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d ? <path d={d} /> : children}
    </svg>
  );
}

/** The square that holds an icon: filled in the tone, or `soft`. */
export function Icon({
  tone,
  soft = false,
  size = "md",
  children,
}: {
  tone: Tone;
  soft?: boolean;
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}) {
  return <span className={`lx-icon lx-icon--${size} t-${tone}${soft ? " lx-icon--soft" : ""}`}>{children}</span>;
}

/** The small capitalised label above a heading. */
export function Tag({ tone = "blue", card = false, children }: { tone?: Tone; card?: boolean; children: ReactNode }) {
  return <span className={`lx-tag t-${tone}${card ? " lx-tag--card" : ""}`}>{children}</span>;
}

/** A tick in a disc, for lists. */
export function Tick({ tone }: { tone: Tone }) {
  return (
    <span className={`lx-tick t-${tone}`} aria-hidden="true">
      <Glyph d="M20 6 9 17l-5-5" size={12} width={3} />
    </span>
  );
}

/**
 * The platform's mark: a hub and three spokes on a disc, drawn with depth (the
 * 2026-10 3D mark — a gradient face, a carved ring, no shine). The same
 * drawing as public/brand.webp and the app icons. `inverse` is the flat white
 * disc for a mark on the accent.
 */
export function Mark({ size = 40, inverse = false }: { size?: number; inverse?: boolean }) {
  // Gradient ids are document-wide, and a page draws the mark more than once.
  const id = useId();
  if (inverse) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="#fff" />
        <path d="M32 16v10.5M45.8 39l-8.7-5M18.2 39l8.7-5" stroke="var(--primary)" strokeWidth="3.6" strokeLinecap="round" />
        <g fill="var(--primary)">
          <circle cx="32" cy="10.5" r="4.6" />
          <circle cx="50.2" cy="42" r="4.6" />
          <circle cx="13.8" cy="42" r="4.6" />
          <circle cx="32" cy="31" r="7" />
        </g>
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}f`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#5C7BF7" />
          <stop offset="1" stopColor="#2440C4" />
        </linearGradient>
        <linearGradient id={`${id}n`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D5DEFF" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}f)`} />
      <circle cx="32" cy="32" r="19" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.22" />
      <circle cx="32" cy="31" r="19" fill="none" stroke="#1A2C8F" strokeWidth="2" opacity="0.45" />
      <path d="M32 16v10.5M45.8 39l-8.7-5M18.2 39l8.7-5" stroke={`url(#${id}n)`} strokeWidth="3.6" strokeLinecap="round" />
      <g fill={`url(#${id}n)`}>
        <circle cx="32" cy="10.5" r="4.6" />
        <circle cx="50.2" cy="42" r="4.6" />
        <circle cx="13.8" cy="42" r="4.6" />
        <circle cx="32" cy="31" r="7" />
      </g>
    </svg>
  );
}

/** Icons the design uses more than once. */
export const I = {
  building: "M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
  shield: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z",
  shieldTick: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM9 12l2 2 4-4",
  fingerprint: "M8 11a4 4 0 1 1 8 0v2M6 14a6 6 0 0 0 12 0M12 11v5",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  lock: "M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V7a4 4 0 0 1 8 0v4",
  key: "M12 15a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM10.85 12.15l7.4-7.4M18 5l3 3M15 8l2 2",
  refresh: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
  pulse: "M3 12h4l3-8 4 16 3-8h4",
  chart: "M3 3v18h18M7 15l4-4 3 3 5-6",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  servers:
    "M5 4h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 13h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zM7 7.5h.01M7 16.5h.01",
  database: "M4 5c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3zM4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  bank: "M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M2 10l10-7 10 7z",
  sparkle: "M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
  gauge: "M12 14l4-4M3.3 19a10 10 0 1 1 17.4 0",
  download: "M12 3v12M7 10l5 5 5-5M5 21h14",
  arrow: "M5 12h14M13 6l6 6-6 6",
  out: "M7 17 17 7M8 7h9v9",
  tick: "M20 6 9 17l-5-5",
};
