"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getShell } from "@/shell/shell";
import { setFormats } from "@/shared/datetime";
import { deviceLineFromUserAgent } from "@/shell/device-line";

export type ColorMode = "light" | "dark" | "system";
/** "" = no choice: the deployment's theme (BRAND_THEME_*) stands. */
export type Accent = "" | "neutral" | "cobalt" | "teal" | "violet" | "emerald";
export type Density = "comfortable" | "compact";
/** The work area's background: grey under the cards (the default), or the shell's own white. */
export type Canvas = "white" | "grey";
/**
 * The shell and dashboards' arrangement: the rail + panel ("classic"), the
 * 2026-10 single sidebar ("v2"), or the 2026-11 «Work» home on that sidebar
 * ("v3": the person's home is a place to hand the assistant a task; every
 * other screen is drawn as in v2).
 */
export type DashboardDesign = "classic" | "v2" | "v3";

/**
 * The appearance screen's own look (the «Өөрийн загвар» design): the shell's
 * four backgrounds, the accent, and how type, buttons and cards are drawn.
 * Light mode only for the colours — they are light swatches, and dark keeps
 * its own surfaces.
 */
export interface Look {
  rail: string;
  side: string;
  head: string;
  work: string;
  cardBg: string;
  accent: LookAccent;
  fs: "sm" | "md" | "lg";
  font: "manrope" | "plex" | "system";
  hw: "medium" | "bold" | "heavy";
  lh: "tight" | "normal" | "loose";
  shape: "pill" | "round" | "square";
  btn: "solid" | "soft" | "outline";
  btnSize: "sm" | "md" | "lg";
  input: "line" | "fill" | "under";
  inShape: "pill" | "round" | "square";
  card: "lg" | "md" | "sm";
  edge: "line" | "none" | "soft";
  tabs: "pill" | "line" | "box";
  density: "loose" | "normal" | "tight";
  menuW: "narrow" | "normal" | "wide";
  menuIcon: "tile" | "plain" | "none";
  railLabel: "on" | "off";
  stroke: "thin" | "normal" | "bold";
  contrast: "normal" | "high";
  links: "plain" | "under";
  focus: "normal" | "strong";
  motion: "full" | "reduced" | "off";
  date: "dot" | "dmy" | "word";
  time: "24" | "12";
  num: "space" | "comma";
}
export type LookAccent = "blue" | "violet" | "teal" | "sky" | "amber" | "coral";
/** The accents, as the design gives them: the colour, its wash, its ink. */
export const LOOK_ACCENTS: Record<LookAccent, { c: string; soft: string; ink: string }> = {
  blue: { c: "#2f4fe0", soft: "#eef3ff", ink: "#2440c4" },
  violet: { c: "#6a4bd6", soft: "#f4f0fe", ink: "#5b3fc4" },
  teal: { c: "#0f9e8a", soft: "#eaf8f4", ink: "#0b7a6b" },
  sky: { c: "#1f8fd6", soft: "#eaf5fd", ink: "#146fa8" },
  amber: { c: "#e58a00", soft: "#fff4e0", ink: "#9a5a00" },
  coral: { c: "#d4442f", soft: "#fdf0ed", ink: "#b23a26" },
};
/** What ships: the Nexus look — the pale-yellow rail, a white frame, the cool grey canvas. */
export const DEFAULT_LOOK: Look = {
  rail: "#fffbf0",
  side: "#ffffff",
  head: "#ffffff",
  work: "#f5f7fc",
  cardBg: "#ffffff",
  accent: "blue",
  fs: "md",
  font: "manrope",
  hw: "bold",
  lh: "normal",
  shape: "pill",
  btn: "solid",
  btnSize: "md",
  input: "line",
  inShape: "round",
  card: "lg",
  edge: "line",
  tabs: "pill",
  density: "normal",
  menuW: "normal",
  menuIcon: "tile",
  railLabel: "on",
  stroke: "normal",
  contrast: "normal",
  links: "plain",
  focus: "normal",
  motion: "full",
  date: "dot",
  time: "24",
  num: "space",
};
/** The choices that are attributes on <html> (globals.css reads them); the
    colours are variables, and the formats go to src/shared/datetime. */
export const LOOK_ATTRIBUTES = [
  "fs",
  "font",
  "hw",
  "lh",
  "shape",
  "btn",
  "btnSize",
  "input",
  "inShape",
  "card",
  "edge",
  "tabs",
  "menuW",
  "menuIcon",
  "railLabel",
  "stroke",
  "contrast",
  "links",
  "focus",
  "motion",
] as const;

/**
 * Puts a look on <html>: attributes for globals.css to read, the colours as
 * variables. public/theme-init.js does the same before the first paint and
 * must stay in step with this.
 */
const LOOK_VARS = [
  "--shell-rail",
  "--shell-side",
  "--shell-head",
  "--background",
  "--card",
  "--accent",
  "--accent-subtle",
  "--accent-subtle-foreground",
];

export function applyLook(root: HTMLElement, look: Look | null, dark: boolean) {
  setFormats(look ?? DEFAULT_LOOK);
  // No look: nothing of one may linger, or a deployment's own theme
  // (BRAND_THEME_*) would stay overridden by a look somebody reset.
  if (!look) {
    for (const key of LOOK_ATTRIBUTES) delete root.dataset[key];
    for (const name of LOOK_VARS) root.style.removeProperty(name);
    return;
  }
  for (const key of LOOK_ATTRIBUTES) root.dataset[key] = look[key];
  root.dataset.density = look.density === "tight" ? "compact" : look.density === "loose" ? "loose" : "comfortable";
  const accent = LOOK_ACCENTS[look.accent] ?? LOOK_ACCENTS.blue;
  const vars: Record<string, string | null> = dark
    ? { "--accent": look.accent === "blue" ? null : accent.c }
    : {
        "--shell-rail": look.rail,
        "--shell-side": look.side,
        "--shell-head": look.head,
        "--background": look.work,
        "--card": look.cardBg,
        "--accent": accent.c,
        "--accent-subtle": accent.soft,
        "--accent-subtle-foreground": accent.ink,
      };
  for (const name of LOOK_VARS) {
    const value = vars[name];
    if (value) root.style.setProperty(name, value);
    else root.style.removeProperty(name);
  }
}

export interface ThemePreferences {
  mode: ColorMode;
  accent: Accent;
  /** True once somebody picked an accent on the appearance screen. A stored
      accent without it is the old default ("neutral") that rode along with
      some other change, and the deployment's theme wins over that. */
  accentChosen?: boolean;
  density: Density;
  canvas: Canvas;
  /** Set once somebody saves the appearance screen; until then the shipped look. */
  look?: Look;
  dashboard: DashboardDesign;
}

const STORAGE_KEY = "gerege_theme";
// No accent by default: the deployment's own theme (src/shell/brand-theme.ts) is what
// a fresh install shows, and a choice here overrides it for this browser only.
const defaults: ThemePreferences = { mode: "light", accent: "", density: "comfortable", canvas: "grey", dashboard: "classic" };

/**
 * The design a browser starts in. The desktop app (the `GeregeShell/desktop`
 * line, src/shell/device-line.ts) is a work tool first, so it opens in «Work»;
 * a choice in the account menu wins over this, there as anywhere.
 * public/theme-init.js makes the same call before the first paint.
 */
function startingDashboard(): DashboardDesign {
  return deviceLineFromUserAgent(navigator.userAgent)?.line === "desktop" ? "v3" : "classic";
}

interface ThemeContextValue extends ThemePreferences {
  resolvedMode: "light" | "dark";
  updateTheme: (next: Partial<ThemePreferences>) => void;
  toggleMode: () => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveMode(mode: ColorMode): "light" | "dark" {
  if (mode !== "system") return mode;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<ThemePreferences>(defaults);
  const [resolvedMode, setResolvedMode] = useState<"light" | "dark">("light");
  /**
   * Whether the stored preferences have been read yet.
   *
   * Without it the first commit ran the effect below with `defaults` still in
   * hand — mode "light" — and painted the document light before the effect
   * above had finished reading localStorage. `public/theme-init.js` has
   * already put the right class on <html> by then, so that pass was not a
   * missing style, it was React actively undoing the pre-paint script and
   * flashing white at anyone who had chosen dark.
   */
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved) {
        // A retired preference (the "design" picker) is dropped, not carried.
        delete saved.design;
        if (saved.accent && !saved.accentChosen) saved.accent = "";
        if (saved.dashboard !== "v2" && saved.dashboard !== "v3") delete saved.dashboard;
        setPreferences({ ...defaults, dashboard: startingDashboard(), ...saved });
      } else setPreferences({ ...defaults, dashboard: startingDashboard() });
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const nextMode = resolveMode(preferences.mode);
      setResolvedMode(nextMode);
      // A class, not a `data-theme` attribute: it is the signal Tailwind's
      // `dark:` variant reads and the one the pre-paint script sets, and two
      // names for one state is how they came to disagree.
      document.documentElement.classList.toggle("dark", nextMode === "dark");
      if (preferences.accent) document.documentElement.dataset.accent = preferences.accent;
      else delete document.documentElement.dataset.accent;
      document.documentElement.dataset.density = preferences.density;
      document.documentElement.dataset.canvas = preferences.canvas;
      // The dashboard design's own stylesheet (app/v2.css) keys on this; v3 wears v2's.
      if (preferences.dashboard !== "classic") document.documentElement.dataset.dashboard = "v2";
      else delete document.documentElement.dataset.dashboard;
      document.documentElement.style.colorScheme = nextMode;
      applyLook(document.documentElement, preferences.look ? { ...DEFAULT_LOOK, ...preferences.look } : null, nextMode === "dark");
      // Бүрхүүлийн доторх харагдац нь хостынхоо платформоос хамаардаг. Хөтөч
      // дээр атрибут огт үлдэхгүй байх нь чухал — эсрэг тохиолдолд web горим
      // native дүрмүүдийг өвлөнө.
      const shell = getShell();
      if (shell) document.documentElement.dataset.shell = shell.platform;
      else delete document.documentElement.dataset.shell;
    };
    apply();
    media.addEventListener("change", apply);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    return () => media.removeEventListener("change", apply);
  }, [preferences, restored]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...preferences,
      resolvedMode,
      updateTheme: (next) => setPreferences((current) => ({ ...current, ...next, ...("accent" in next ? { accentChosen: true } : {}) })),
      toggleMode: () =>
        setPreferences((current) => ({
          ...current,
          mode: resolveMode(current.mode) === "dark" ? "light" : "dark",
        })),
      resetTheme: () => setPreferences(defaults),
    }),
    [preferences, resolvedMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The chosen dashboard design; "classic" outside a ThemeProvider (tests, embeds). */
export function useDashboardDesign(): DashboardDesign {
  return useContext(ThemeContext)?.dashboard ?? "classic";
}

/** The theme, or null outside a ThemeProvider (tests, embeds). */
export function useOptionalTheme() {
  return useContext(ThemeContext);
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
