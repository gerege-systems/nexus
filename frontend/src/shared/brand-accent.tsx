"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { useBrand } from "@/shared/brand-context";

/**
 * Paints its subtree in the deployment's own colour.
 *
 * `BRAND_THEME_COLOR` used to reach only the browser's toolbar and the
 * installed app's window. An app screen — a wallet, a meter, a permit — is the
 * product a person came to the deployment for, and drawing it in the core's
 * default blue on a deployment whose colour is something else is drawing it as
 * somebody else's product. Inside this wrapper the accent token *is* the
 * brand colour; app/app-screens.css derives hover, soft and ring from it.
 *
 * Two values are handed down, both as custom properties so that no hex is
 * written into a class: the colour, and the text colour that reads on it —
 * picked here by contrast, because a pale brand colour with white text on it
 * is a button nobody can read, and CSS cannot choose between two colours by
 * luminance on its own.
 *
 * An accent somebody chose explicitly (Settings → Appearance, or
 * BRAND_THEME_ACCENT) still wins; see the CSS. A deployment with a pasted
 * theme and no BRAND_THEME_COLOR has no colour here (Brand.accentColor), and
 * a colour that is not a hex colour changes nothing — the theme's accent stays, which is what the
 * deployment had before this existed.
 */
export function BrandAccent({ children, className }: { children: ReactNode; className?: string }) {
  const brand = useBrand();
  const colour = normaliseHex(brand.accentColor);
  const scope = useMemo<BrandAccentScope | null>(
    () =>
      colour
        ? { className: "brand-accent", style: { "--brand-accent": colour, "--brand-on-accent": readableOn(colour) } as CSSProperties }
        : null,
    [colour],
  );
  if (!scope) return <div className={className}>{children}</div>;
  return (
    <ScopeContext.Provider value={scope}>
      <div className={className ? `${scope.className} ${className}` : scope.className} style={scope.style} data-brand-accent="">
        {children}
      </div>
    </ScopeContext.Provider>
  );
}

export interface BrandAccentScope {
  className: string;
  style: CSSProperties;
}

const ScopeContext = createContext<BrandAccentScope | null>(null);

/**
 * The class and custom properties that make a subtree brand-coloured, for
 * content that leaves the DOM subtree it was declared in: a sheet or a dialog
 * is portalled to <body>, out from under the wrapper, and would otherwise be
 * drawn in the theme's accent beside a screen drawn in the brand's.
 * StackedSheet applies it; null outside a BrandAccent.
 */
export function useBrandAccentScope(): BrandAccentScope | null {
  return useContext(ScopeContext);
}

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
