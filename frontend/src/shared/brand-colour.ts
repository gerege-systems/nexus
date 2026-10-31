/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The brand colour's arithmetic, server- and client-safe: BrandAccent paints a
// subtree with it, and the root layout paints the whole page (app/layout.tsx).

/** `#abc` or `#aabbcc` (any case) as `#aabbcc`; anything else is null. */
export function normaliseHex(value: string | undefined): string | null {
  const raw = (value || "").trim();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(raw);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
  return /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : null;
}

// The two text colours a filled accent can carry: white, or the near-black the
// library's dark-mode accent text uses.
const LIGHT = "#ffffff";
const DARK = "#0b0f19";

/**
 * White, unless white does not read on `hex` — then whichever of the two has
 * the higher WCAG contrast.
 *
 * Not simply the higher of the two: WCAG 2's luminance ratio is known to
 * over-rate dark text on saturated mid-tones (APCA was written to correct it),
 * and it scores #3A6DFF a hair better under near-black than under white, which
 * no person looking at the two would agree with. White is what a brand blue,
 * violet or green is designed to carry; once it clears 4:1 it stays.
 */
export function readableOn(hex: string): string {
  const background = luminance(hex);
  const onLight = (luminance(LIGHT) + 0.05) / (background + 0.05);
  if (onLight >= 4) return LIGHT;
  const onDark = (background + 0.05) / (luminance(DARK) + 0.05);
  return onLight >= onDark ? LIGHT : DARK;
}

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
