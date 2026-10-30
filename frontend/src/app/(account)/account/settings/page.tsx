"use client";

import React, { useEffect, useState } from "react";
import {
  Accessibility,
  Calendar,
  Columns2,
  Palette,
  PanelsTopLeft,
  RectangleHorizontal,
  Type,
  Paintbrush,
  Gauge,
  ShieldCheck,
  Plug,
  Store,
  LayoutGrid,
} from "lucide-react";
import { Button, Switch, cn, toast } from "@gerege-systems/ui";
import { ColorMode, DEFAULT_LOOK, LOOK_ACCENTS, Look, LookAccent, useTheme } from "@/shell/theme";
import { DEFAULT_LOCALES, LOCALES, TranslationKey, useI18n } from "@/shared/i18n";

/**
 * «Харагдах байдал»: the colour mode and everything the shell and the work
 * area are drawn with — colours, type, buttons and fields, cards and tabs, the
 * menu, accessibility, and how dates and numbers are written — by category,
 * against a preview of the workspace. The choices are a draft until saved;
 * saved, they are this browser's (src/shell/theme.tsx applyLook, src/shared/datetime).
 */

type Draft = Look & { mode: ColorMode };
type Swatch = [string, TranslationKey];
const RAILS: Swatch[] = [
  ["#fffbf0", "appearance.look.color.pale_yellow"],
  ["#dce5ff", "appearance.look.color.blue"],
  ["#f4f0fe", "appearance.look.color.violet"],
  ["#eaf8f4", "appearance.look.color.green"],
  ["#f1f4fa", "appearance.look.color.grey"],
  ["#ffffff", "appearance.look.color.white"],
];
const SIDES: Swatch[] = [
  ["#ffffff", "appearance.look.color.white"],
  ["#f8fafd", "appearance.look.color.grey"],
  ["#fffbf0", "appearance.look.color.pale_yellow"],
  ["#f6f8ff", "appearance.look.color.blue"],
];
const HEADS: Swatch[] = [
  ["#ffffff", "appearance.look.color.white"],
  ["#fffbf0", "appearance.look.color.pale_yellow"],
  ["#f8fafd", "appearance.look.color.grey"],
  ["#f6f8ff", "appearance.look.color.blue"],
];
const WORKS: Swatch[] = [
  ["#f5f7fc", "appearance.look.color.cool_grey"],
  ["#f7f5f0", "appearance.look.color.warm_grey"],
  ["#ffffff", "appearance.look.color.white"],
  ["#f3f6ff", "appearance.look.color.blue"],
];
const CARDS: Swatch[] = [
  ["#ffffff", "appearance.look.color.white"],
  ["#fcfdff", "appearance.look.color.bluish"],
  ["#fffdf8", "appearance.look.color.warm"],
];

type Row =
  | { kind: "seg"; key: keyof Draft; values: string[]; labels?: Record<string, string> }
  | { kind: "swatch"; key: "rail" | "side" | "head" | "work" | "cardBg"; swatches: Swatch[] }
  | { kind: "accent" };
type Category = { id: string; icon: React.ReactNode; rows: Row[]; presets?: boolean; languages?: boolean };

// The format options are named by what they produce.
const FORMAT_LABELS: Record<string, string> = {
  dot: "2026.10.24",
  dmy: "24.10.2026",
  word: "10 сарын 24",
  "24": "14:02",
  "12": "2:02 ҮХ",
  space: "1 234 567",
  comma: "1,234,567",
};
const CATEGORIES: Category[] = [
  { id: "theme", icon: <Palette />, presets: true, rows: [{ kind: "seg", key: "mode", values: ["light", "dark", "system"] }] },
  {
    id: "color",
    icon: <Paintbrush />,
    rows: [
      { kind: "accent" },
      { kind: "swatch", key: "rail", swatches: RAILS },
      { kind: "swatch", key: "side", swatches: SIDES },
      { kind: "swatch", key: "head", swatches: HEADS },
      { kind: "swatch", key: "work", swatches: WORKS },
      { kind: "swatch", key: "cardBg", swatches: CARDS },
    ],
  },
  {
    id: "text",
    icon: <Type />,
    rows: [
      { kind: "seg", key: "fs", values: ["sm", "md", "lg"] },
      { kind: "seg", key: "font", values: ["manrope", "plex", "system"] },
      { kind: "seg", key: "hw", values: ["medium", "bold", "heavy"] },
      { kind: "seg", key: "lh", values: ["tight", "normal", "loose"] },
    ],
  },
  {
    id: "controls",
    icon: <RectangleHorizontal />,
    rows: [
      { kind: "seg", key: "shape", values: ["pill", "round", "square"] },
      { kind: "seg", key: "btn", values: ["solid", "soft", "outline"] },
      { kind: "seg", key: "btnSize", values: ["sm", "md", "lg"] },
      { kind: "seg", key: "input", values: ["line", "fill", "under"] },
      { kind: "seg", key: "inShape", values: ["pill", "round", "square"] },
    ],
  },
  {
    id: "surfaces",
    icon: <Columns2 />,
    rows: [
      { kind: "seg", key: "card", values: ["lg", "md", "sm"] },
      { kind: "seg", key: "edge", values: ["line", "none", "soft"] },
      { kind: "seg", key: "tabs", values: ["pill", "line", "box"] },
      { kind: "seg", key: "density", values: ["loose", "normal", "tight"] },
    ],
  },
  {
    id: "nav",
    icon: <PanelsTopLeft />,
    rows: [
      { kind: "seg", key: "menuW", values: ["narrow", "normal", "wide"] },
      { kind: "seg", key: "menuIcon", values: ["tile", "plain", "none"] },
      { kind: "seg", key: "railLabel", values: ["on", "off"] },
      { kind: "seg", key: "stroke", values: ["thin", "normal", "bold"] },
    ],
  },
  {
    id: "a11y",
    icon: <Accessibility />,
    rows: [
      { kind: "seg", key: "contrast", values: ["normal", "high"] },
      { kind: "seg", key: "links", values: ["plain", "under"] },
      { kind: "seg", key: "focus", values: ["normal", "strong"] },
      { kind: "seg", key: "motion", values: ["full", "reduced", "off"] },
    ],
  },
  {
    id: "locale",
    icon: <Calendar />,
    languages: true,
    rows: [
      { kind: "seg", key: "date", values: ["dot", "dmy", "word"], labels: FORMAT_LABELS },
      { kind: "seg", key: "time", values: ["24", "12"], labels: FORMAT_LABELS },
      { kind: "seg", key: "num", values: ["space", "comma"], labels: FORMAT_LABELS },
    ],
  },
];

const PRESETS: { name: TranslationKey | string; note: TranslationKey; look: Partial<Draft> }[] = [
  {
    name: "Nexus",
    note: "appearance.look.preset.nexus",
    look: {
      mode: "light",
      rail: "#fffbf0",
      side: "#ffffff",
      head: "#ffffff",
      work: "#f5f7fc",
      cardBg: "#ffffff",
      accent: "blue",
      shape: "pill",
      btn: "solid",
      card: "lg",
      edge: "line",
      tabs: "pill",
    },
  },
  {
    name: "ContractMN",
    note: "appearance.look.preset.contract",
    look: {
      mode: "light",
      rail: "#ffffff",
      side: "#ffffff",
      head: "#ffffff",
      work: "#f5f7fc",
      cardBg: "#ffffff",
      accent: "blue",
      shape: "pill",
      btn: "solid",
      card: "lg",
      edge: "line",
      tabs: "pill",
    },
  },
  {
    name: "appearance.look.preset.green_name",
    note: "appearance.look.preset.green",
    look: {
      mode: "light",
      rail: "#eaf8f4",
      side: "#ffffff",
      head: "#ffffff",
      work: "#f7f5f0",
      cardBg: "#fffdf8",
      accent: "teal",
      shape: "round",
      btn: "solid",
      card: "md",
      edge: "line",
      tabs: "line",
    },
  },
  {
    name: "appearance.look.preset.violet_name",
    note: "appearance.look.preset.violet",
    look: {
      mode: "light",
      rail: "#f4f0fe",
      side: "#ffffff",
      head: "#ffffff",
      work: "#f5f7fc",
      cardBg: "#ffffff",
      accent: "violet",
      shape: "round",
      btn: "soft",
      card: "md",
      edge: "soft",
      tabs: "pill",
    },
  },
  {
    name: "appearance.look.preset.formal_name",
    note: "appearance.look.preset.formal",
    look: {
      mode: "light",
      rail: "#f1f4fa",
      side: "#ffffff",
      head: "#ffffff",
      work: "#ffffff",
      cardBg: "#ffffff",
      accent: "sky",
      shape: "square",
      btn: "solid",
      card: "sm",
      edge: "line",
      tabs: "box",
    },
  },
  {
    name: "appearance.look.preset.night_name",
    note: "appearance.look.preset.night",
    look: {
      mode: "dark",
      rail: "#fffbf0",
      side: "#ffffff",
      head: "#ffffff",
      work: "#f5f7fc",
      cardBg: "#ffffff",
      accent: "blue",
      shape: "pill",
      btn: "solid",
      card: "lg",
      edge: "line",
      tabs: "pill",
    },
  },
];

const DEFAULT_DRAFT: Draft = { ...DEFAULT_LOOK, mode: "light" };
const differences = (a: Draft, b: Draft) => (Object.keys(DEFAULT_DRAFT) as (keyof Draft)[]).filter((key) => a[key] !== b[key]).length;
const has = (look: Draft, part: Partial<Draft>) => (Object.keys(part) as (keyof Draft)[]).every((key) => look[key] === part[key]);

export default function AppearanceSettingsPage() {
  const { t } = useI18n();
  const theme = useTheme();
  const saved: Draft = { ...DEFAULT_LOOK, ...theme.look, mode: theme.mode };
  const [draft, setDraft] = useState<Draft>(saved);
  const [category, setCategory] = useState("theme");
  // The stored look arrives after the first render (localStorage); follow it
  // until somebody starts changing things.
  const savedKey = JSON.stringify(saved);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!touched) setDraft(JSON.parse(savedKey));
  }, [savedKey, touched]);
  const change = (next: Partial<Draft>) => {
    setTouched(true);
    setDraft((current) => ({ ...current, ...next }));
  };
  const fromDefault = differences(draft, DEFAULT_DRAFT);
  const dirty = differences(draft, saved) > 0;
  const name = (key: string) => (key.startsWith("appearance.") ? t(key as TranslationKey) : key);
  const current = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0];

  function save() {
    const { mode, ...look } = draft;
    // A saved look carries its own accent, so the older accent presets step aside.
    theme.updateTheme({ look, mode, accent: "", density: look.density === "tight" ? "compact" : "comfortable" });
    setTouched(false);
    toast({ title: t("appearance.look.saved"), variant: "success" });
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-extrabold tracking-[0.1em] text-accent-subtle-foreground uppercase">
            {t("appearance.look.eyebrow")}
          </p>
          <h1 className="flex items-center gap-3 text-[28px] leading-[1.1] text-foreground">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent-soft text-accent [&>svg]:size-5">
              <Palette />
            </span>
            {t("appearance.look.title")}
          </h1>
          <p className="text-sm text-subtle">{t("appearance.look.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "flex items-center gap-2 rounded-full bg-[var(--tone-soft)] px-3 py-1.5 text-xs font-bold text-[var(--tone-ink)]",
              fromDefault ? "tone-amber" : "tone-teal",
            )}
          >
            <i aria-hidden className="size-[7px] rounded-full bg-[var(--tone-fg)]" />
            {fromDefault ? t("appearance.look.changes", { n: fromDefault }) : t("appearance.look.reset")}
          </span>
          <Button variant="outline" onClick={() => change(DEFAULT_DRAFT)}>
            {t("appearance.look.reset")}
          </Button>
          <Button onClick={save} disabled={!dirty}>
            {t("base.action.save")}
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[200px_minmax(0,1fr)] 2xl:grid-cols-[200px_380px_minmax(0,1fr)]">
        <nav
          aria-label={t("appearance.look.cat")}
          className="flex flex-col gap-0.5 rounded-3xl border border-line bg-surface p-2 max-lg:flex-row max-lg:overflow-x-auto max-lg:[scrollbar-width:none]"
        >
          {CATEGORIES.map((c) => {
            const on = c.id === category;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setCategory(c.id)}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-2.5 rounded-[14px] px-2.5 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on
                    ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                    : "font-semibold text-[#39415f] hover:bg-background-subtle dark:text-muted",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-[8px] [&>svg]:size-4",
                    on ? "bg-surface text-accent" : "bg-[#f4f6fa] text-subtle dark:bg-background-muted",
                  )}
                >
                  {c.icon}
                </span>
                {t(`appearance.look.cat.${c.id}` as TranslationKey)}
              </button>
            );
          })}
        </nav>

        <section className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-[18px]">
          <span className="flex flex-col gap-1">
            <h2 className="text-base font-bold text-foreground">{t(`appearance.look.cat.${current.id}` as TranslationKey)}</h2>
            <span className="text-xs leading-normal text-subtle">{t(`appearance.look.cat.${current.id}_hint` as TranslationKey)}</span>
          </span>

          {current.presets && (
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map((preset) => {
                const on = has(draft, preset.look);
                const dark = preset.look.mode === "dark";
                const accent = LOOK_ACCENTS[preset.look.accent as LookAccent].c;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => change(preset.look)}
                    className={cn(
                      "flex flex-col gap-2 rounded-[14px] border-[1.5px] bg-surface p-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      on ? "border-accent" : "border-line hover:border-line-strong",
                    )}
                  >
                    <span aria-hidden className="grid h-11 grid-cols-[12px_22px_1fr] overflow-hidden rounded-[8px] border border-line">
                      <span style={{ background: dark ? "#1b2350" : preset.look.rail }} />
                      <span style={{ background: dark ? "#141a3d" : preset.look.side }} />
                      <span className="flex items-end gap-[3px] p-[5px]" style={{ background: dark ? "#0e1330" : preset.look.work }}>
                        <span className="h-[7px] w-[18px] rounded-[4px]" style={{ background: accent }} />
                        <span className="h-[7px] w-3 rounded-[4px]" style={{ background: dark ? "#1b2350" : "#ffffff" }} />
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-col gap-px">
                      <b className="truncate text-sm text-foreground">{name(preset.name)}</b>
                      <span className="truncate text-xs text-subtle">{t(preset.note)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {current.rows.map((row) => (
            <Control key={row.kind === "accent" ? "accent" : row.key} row={row} draft={draft} change={change} />
          ))}

          {current.languages && <Languages />}
        </section>

        <Preview draft={draft} className="lg:col-span-2 2xl:col-span-1" />
      </div>
    </div>
  );
}

/** One row of the chosen category: a segmented choice, a row of swatches, or the accents. */
function Control({ row, draft, change }: { row: Row; draft: Draft; change: (next: Partial<Draft>) => void }) {
  const { t } = useI18n();
  if (row.kind === "accent") {
    const label = t("appearance.look.accent");
    return (
      <div className="flex flex-col gap-2">
        <span className="flex justify-between gap-2 text-xs font-bold text-muted">
          {label}
          <span className="org-faint font-semibold">{t(`appearance.look.accent.${draft.accent}` as TranslationKey)}</span>
        </span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
          {(Object.keys(LOOK_ACCENTS) as LookAccent[]).map((accent) => (
            <button
              key={accent}
              type="button"
              role="radio"
              aria-checked={draft.accent === accent}
              title={t(`appearance.look.accent.${accent}` as TranslationKey)}
              aria-label={t(`appearance.look.accent.${accent}` as TranslationKey)}
              onClick={() => change({ accent })}
              className="size-9 rounded-full border-[3px] border-surface outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{
                background: LOOK_ACCENTS[accent].c,
                boxShadow: draft.accent === accent ? `0 0 0 2px ${LOOK_ACCENTS[accent].c}` : undefined,
              }}
            />
          ))}
        </div>
      </div>
    );
  }
  const label = t((row.key === "mode" ? "appearance.look.mode" : `appearance.look.${row.key}`) as TranslationKey);
  if (row.kind === "swatch") {
    const chosen = row.swatches.find(([color]) => color === draft[row.key]);
    return (
      <div className="flex flex-col gap-2">
        <span className="flex justify-between gap-2 text-xs font-bold text-muted">
          {label}
          <span className="org-faint font-semibold">{chosen ? t(chosen[1]) : draft[row.key]}</span>
        </span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
          {row.swatches.map(([color, swatchName]) => (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={draft[row.key] === color}
              title={t(swatchName)}
              aria-label={t(swatchName)}
              onClick={() => change({ [row.key]: color })}
              className="size-9 rounded-[12px] border border-[#dce2ef] outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{ background: color, boxShadow: draft[row.key] === color ? "0 0 0 2px #2f4fe0" : undefined }}
            />
          ))}
        </div>
      </div>
    );
  }
  const optionName = (value: string) =>
    row.labels?.[value] ?? t((row.key === "mode" ? `appearance.mode.${value}` : `appearance.look.${row.key}.${value}`) as TranslationKey);
  const value = String(draft[row.key]);
  return (
    <div className="flex flex-col gap-2">
      <span className="flex justify-between gap-2 text-xs font-bold text-muted">
        {label}
        <span className="org-faint font-semibold">{optionName(value)}</span>
      </span>
      <div className="flex gap-1 rounded-full border border-line bg-surface p-1" role="radiogroup" aria-label={label}>
        {row.values.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            onClick={() => change({ [row.key]: option } as Partial<Draft>)}
            className={cn(
              "h-[34px] min-w-0 flex-1 truncate rounded-full px-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
              value === option
                ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                : "font-semibold text-muted hover:text-foreground",
            )}
          >
            {optionName(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Which languages the interface offers; they change at once, as before. */
function Languages() {
  const { t, availableLocales, setLocaleEnabled } = useI18n();
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-4">
      <span className="flex flex-col gap-1">
        <b className="text-sm text-foreground">{t("appearance.field.languages")}</b>
        <span className="text-xs text-subtle">{t("appearance.view.languages_hint")}</span>
      </span>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
        {LOCALES.map((option) => (
          <li key={option.code} className="flex items-center gap-3 px-3.5 py-2.5">
            <span className="min-w-0 truncate text-sm font-semibold text-foreground">{option.label}</span>
            <span className="org-faint font-mono text-xs uppercase">{option.code}</span>
            <span className="ms-auto">
              {DEFAULT_LOCALES.includes(option.code) ? (
                // Not a disabled control: there is nothing to press, so the
                // state is stated rather than shown as a dead switch.
                <span className="text-xs text-subtle">{t("appearance.state.language_always")}</span>
              ) : (
                <Switch
                  label={option.label}
                  hideLabel
                  checked={availableLocales.includes(option.code)}
                  onCheckedChange={(next) => setLocaleEnabled(option.code, next)}
                />
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PREVIEW_FONT = {
  manrope: "var(--font-landing), system-ui, sans-serif",
  plex: "var(--font-plex-sans), system-ui, sans-serif",
  system: "system-ui, -apple-system, sans-serif",
};
const RADIUS = { pill: "999px", round: "12px", square: "6px" };
const SPACE = { loose: ["26px", "18px"], normal: ["20px", "14px"], tight: ["14px", "10px"] };

/**
 * The workspace in miniature, drawn from the draft rather than from the page's
 * own tokens: it has to show a look before it is applied — dark mode and high
 * contrast included, with the design's own values for both.
 */
function Preview({ draft, className }: { draft: Draft; className?: string }) {
  const { t } = useI18n();
  const dark =
    draft.mode === "dark" ||
    (draft.mode === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const high = draft.contrast === "high";
  const a = LOOK_ACCENTS[draft.accent];
  const T = dark
    ? {
        rail: "#1b2350",
        side: "#141a3d",
        head: "#141a3d",
        work: "#0e1330",
        card: "#182046",
        text: "#eef1ff",
        muted: high ? "#c5cceb" : "#9aa3c8",
        line: high ? "#4a5690" : "#263066",
        track: "#263066",
        soft: "rgba(120,145,255,0.16)",
        ink: "#afc0ff",
        fill: "#222b5a",
      }
    : {
        rail: draft.rail,
        side: draft.side,
        head: draft.head,
        work: draft.work,
        card: draft.cardBg,
        text: high ? "#050b2e" : "#0f1a4a",
        muted: high ? "#39415f" : "#5f6989",
        line: high ? "#b4bcd3" : "#e8ecf5",
        track: "#eef1f7",
        soft: a.soft,
        ink: a.ink,
        fill: "#f1f4fa",
      };
  const r = RADIUS[draft.shape];
  const [pad, gap] = SPACE[draft.density];
  const btn = {
    solid: {
      primary: { background: a.c, color: "#fff", border: `1px solid ${a.c}` },
      secondary: { background: T.card, color: T.text, border: `1px solid ${T.line}` },
    },
    soft: {
      primary: { background: T.soft, color: T.ink, border: "1px solid transparent" },
      secondary: { background: T.fill, color: T.text, border: "1px solid transparent" },
    },
    outline: {
      primary: { background: "transparent", color: T.ink, border: `1px solid ${a.c}` },
      secondary: { background: "transparent", color: T.muted, border: `1px solid ${T.line}` },
    },
  }[draft.btn];
  const btnH = { sm: "2.2em", md: "2.6em", lg: "3em" }[draft.btnSize];
  const field: React.CSSProperties = {
    borderRadius: draft.input === "under" ? 0 : RADIUS[draft.inShape],
    background: draft.input === "fill" ? T.fill : draft.input === "under" ? "transparent" : T.card,
    border: `1px solid ${draft.input === "fill" ? "transparent" : T.line}`,
    borderWidth: draft.input === "under" ? "0 0 1.5px 0" : "1px",
  };
  const card: React.CSSProperties = {
    borderRadius: { lg: "20px", md: "14px", sm: "8px" }[draft.card],
    background: T.card,
    border: `1px solid ${draft.edge === "line" ? T.line : "transparent"}`,
    boxShadow: draft.edge === "soft" ? "0 6px 18px -10px rgba(15,26,74,0.25)" : "none",
  };
  const hw = { medium: 600, bold: 700, heavy: 800 }[draft.hw];
  const link: React.CSSProperties = { color: T.ink, fontWeight: 700, textDecoration: draft.links === "under" ? "underline" : "none" };
  const stroke = { thin: 1.5, normal: 2, bold: 2.6 }[draft.stroke];
  const clock = (h: number, m: number) =>
    draft.time === "24"
      ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
      : `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "ҮӨ" : "ҮХ"}`;
  const day = { dot: "2026.03.12", dmy: "12.03.2026", word: "3 сарын 12" }[draft.date];
  const yesterday = { dot: "10.23", dmy: "23.10", word: "10/23" }[draft.date];
  const group = (n: string) => (draft.num === "space" ? n.replace(/,/g, " ") : n);
  const menu = [
    { label: t("appearance.look.sample.dashboard"), icon: <Gauge />, on: true },
    { label: t("appearance.look.sample.access"), icon: <ShieldCheck />, on: false },
    { label: t("appearance.look.sample.integrations"), icon: <Plug />, on: false },
  ];
  const tabs = [t("home.tab.overview"), t("home.tab.activity"), t("home.tab.profile")];
  return (
    <section
      className={cn("overflow-hidden rounded-3xl border border-line bg-surface 2xl:sticky 2xl:top-5", className)}
      aria-label={t("appearance.look.preview")}
    >
      <div className="flex items-center justify-between border-b border-line px-[18px] py-3">
        <b className="text-sm text-foreground">{t("appearance.look.preview")}</b>
        <span className="org-faint text-xs">{t("appearance.look.scope_me")}</span>
      </div>
      {/* A desktop in miniature: on a phone it keeps a desktop's width and the
          preview scrolls sideways, rather than squeezing three columns into one. */}
      <div className="overflow-x-auto bg-[#f1f4fa] p-4 dark:bg-background-subtle" aria-hidden>
        <div
          className="grid min-h-[640px] min-w-[620px] overflow-hidden rounded-2xl border border-[#dce2ef] [&_svg]:size-4"
          style={{
            gridTemplateColumns: `${draft.railLabel === "on" ? "64px" : "52px"} ${{ narrow: "150px", normal: "180px", wide: "210px" }[draft.menuW]} minmax(0,1fr)`,
            fontFamily: PREVIEW_FONT[draft.font],
            fontSize: { sm: "13px", md: "14px", lg: "16px" }[draft.fs],
            lineHeight: { tight: 1.3, normal: 1.5, loose: 1.7 }[draft.lh],
            color: T.text,
            ["--stroke" as string]: stroke,
          }}
        >
          <div className="flex flex-col items-center gap-2 py-3" style={{ background: T.rail, borderRight: `1px solid ${T.line}` }}>
            <span className="size-8 rounded-[10px]" style={{ background: a.c }} />
            <span className="mt-1.5 flex flex-col items-center gap-[3px]">
              <span
                className="grid size-8 place-items-center rounded-[10px] [&_svg]:[stroke-width:var(--stroke)]"
                style={{ background: T.card, border: `1px solid ${T.line}`, color: a.c }}
              >
                <LayoutGrid />
              </span>
              {draft.railLabel === "on" && (
                <span className="text-[10px] font-bold" style={{ color: T.ink }}>
                  {t("web.label.platform")}
                </span>
              )}
            </span>
            <span className="flex flex-col items-center gap-[3px]">
              <span
                className="grid size-8 place-items-center rounded-[10px] [&_svg]:[stroke-width:var(--stroke)]"
                style={{ color: T.muted }}
              >
                <Store />
              </span>
              {draft.railLabel === "on" && (
                <span className="text-[10px] font-semibold" style={{ color: T.muted }}>
                  {t("web.label.store_short")}
                </span>
              )}
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-[3px] px-2.5 py-3" style={{ background: T.side, borderRight: `1px solid ${T.line}` }}>
            <span
              className="mb-2 flex min-w-0 items-center gap-2 rounded-[10px] p-2"
              style={{ background: T.card, border: `1px solid ${T.line}` }}
            >
              <span className="size-6 shrink-0 rounded-[7px]" style={{ background: a.c }} />
              <b className="truncate">Dev байгууллага</b>
            </span>
            <span className="px-2 pt-1.5 pb-0.5 text-[0.75em] font-extrabold tracking-[0.08em] uppercase" style={{ color: T.muted }}>
              {t("web.menu.organisation")}
            </span>
            {menu.map((item) => (
              <span
                key={item.label}
                className="flex items-center gap-2 truncate rounded-[10px] px-2 py-[7px]"
                style={{ background: item.on ? T.soft : "transparent", color: item.on ? T.ink : T.text, fontWeight: item.on ? 700 : 600 }}
              >
                {draft.menuIcon !== "none" && (
                  <span
                    className="grid size-6 shrink-0 place-items-center rounded-[7px] [&_svg]:size-3.5 [&_svg]:[stroke-width:var(--stroke)]"
                    style={{
                      background: draft.menuIcon === "tile" ? (item.on ? T.card : dark ? "#222b5a" : "#f4f6fa") : "transparent",
                      color: item.on ? a.c : T.muted,
                    }}
                  >
                    {item.icon}
                  </span>
                )}
                {item.label}
              </span>
            ))}
          </div>
          <div className="flex min-w-0 flex-col" style={{ background: T.work }}>
            <div
              className="flex h-[52px] items-center justify-between gap-3 px-4"
              style={{ background: T.head, borderBottom: `1px solid ${T.line}` }}
            >
              <span className="truncate" style={{ color: T.muted }}>
                {t("web.label.platform")} › <b style={{ color: T.text }}>{t("appearance.look.sample.dashboard")}</b>
              </span>
              <span className="flex h-[2.4em] max-w-[220px] flex-1 items-center px-2.5 text-[0.9em]" style={{ ...field, color: T.muted }}>
                {t("appearance.look.sample.search")}
              </span>
            </div>
            <div className="flex flex-col" style={{ padding: pad, gap }}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <span className="flex flex-col gap-1">
                  <b className="text-[1.6em] leading-[1.15] tracking-[-0.02em]" style={{ fontWeight: hw }}>
                    Gerege Systems LLC
                  </b>
                  <span className="text-[0.9em]" style={{ color: T.muted }}>
                    {t("appearance.look.sample.sub")} · <span style={link}>{t("appearance.look.sample.profile")}</span>
                  </span>
                </span>
                <span className="flex gap-2">
                  <span className="flex items-center px-[1.1em] font-bold" style={{ height: btnH, borderRadius: r, ...btn.secondary }}>
                    {t("appearance.look.sample.invite")}
                  </span>
                  <span
                    className="flex items-center px-[1.1em] font-bold"
                    style={{
                      height: btnH,
                      borderRadius: r,
                      ...btn.primary,
                      outline: draft.focus === "strong" ? `3px solid ${a.c}` : "none",
                      outlineOffset: 2,
                    }}
                  >
                    App Store
                  </span>
                </span>
              </div>

              {draft.tabs === "pill" && (
                <span className="flex w-max gap-1 p-1" style={{ borderRadius: r, background: T.card, border: `1px solid ${T.line}` }}>
                  {tabs.map((tab, i) => (
                    <span
                      key={tab}
                      className="px-[1em] py-[0.4em]"
                      style={{
                        borderRadius: r,
                        background: i === 0 ? T.soft : "transparent",
                        color: i === 0 ? T.ink : T.muted,
                        fontWeight: i === 0 ? 700 : 600,
                      }}
                    >
                      {tab}
                    </span>
                  ))}
                </span>
              )}
              {draft.tabs === "line" && (
                <span className="flex gap-[18px]" style={{ borderBottom: `1px solid ${T.line}` }}>
                  {tabs.map((tab, i) => (
                    <span
                      key={tab}
                      className="-mb-px px-[0.2em] py-[0.4em]"
                      style={{
                        color: i === 0 ? T.ink : T.muted,
                        fontWeight: i === 0 ? 700 : 600,
                        borderBottom: i === 0 ? `2px solid ${a.c}` : "none",
                      }}
                    >
                      {tab}
                    </span>
                  ))}
                </span>
              )}
              {draft.tabs === "box" && (
                <span className="flex w-max overflow-hidden rounded-[10px]" style={{ border: `1px solid ${T.line}` }}>
                  {tabs.map((tab, i) => (
                    <span
                      key={tab}
                      className="px-[1em] py-[0.4em]"
                      style={{
                        background: i === 0 ? a.c : T.card,
                        color: i === 0 ? "#fff" : T.muted,
                        fontWeight: i === 0 ? 700 : 600,
                        borderLeft: i ? `1px solid ${T.line}` : "none",
                      }}
                    >
                      {tab}
                    </span>
                  ))}
                </span>
              )}

              <div className="grid grid-cols-3" style={{ gap }}>
                {(
                  [
                    ["appearance.look.sample.members", "48", 80],
                    ["appearance.look.sample.apps", "7", 55],
                    ["appearance.look.sample.week", group("1,312"), 68],
                  ] as [TranslationKey, string, number][]
                ).map(([stat, value, share]) => (
                  <span key={stat} className="flex min-w-0 flex-col gap-1.5" style={{ ...card, padding: gap }}>
                    <span className="truncate font-semibold" style={{ color: T.muted }}>
                      {t(stat)}
                    </span>
                    <b className="text-[2em] leading-none tracking-[-0.03em]" style={{ fontWeight: hw }}>
                      {value}
                    </b>
                    <span className="h-[5px] overflow-hidden rounded-full" style={{ background: T.track }}>
                      <span className="block h-full" style={{ width: `${share}%`, background: a.c }} />
                    </span>
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] max-sm:grid-cols-1" style={{ gap }}>
                <div className="overflow-hidden" style={card}>
                  <div className="flex justify-between px-3.5 py-2.5" style={{ borderBottom: `1px solid ${T.line}` }}>
                    <b style={{ fontWeight: hw }}>{t("appearance.look.sample.recent")}</b>
                    <span style={link}>{t("appearance.look.sample.all")}</span>
                  </div>
                  {(
                    [
                      ["appearance.look.sample.r1", t("appearance.look.sample.r1o"), clock(14, 2)],
                      ["appearance.look.sample.r2", "Сараа Г.", clock(9, 15)],
                      ["appearance.look.sample.r3", t("appearance.look.sample.r3o"), yesterday],
                    ] as [TranslationKey, string, string][]
                  ).map(([action, target, when], i) => (
                    <div
                      key={action}
                      className="flex items-center gap-2.5 px-3.5 py-[9px]"
                      style={{ borderTop: i ? `1px solid ${T.line}` : "none" }}
                    >
                      <span className="size-[2.2em] shrink-0 rounded-[9px]" style={{ background: T.soft }} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <b className="truncate">{t(action)}</b>
                        <span className="truncate text-[0.86em]" style={{ color: T.muted }}>
                          {target}
                        </span>
                      </span>
                      <span className="shrink-0 text-[0.86em] whitespace-nowrap" style={{ color: T.muted }}>
                        {when}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-2.5" style={{ ...card, padding: gap }}>
                  <b style={{ fontWeight: hw }}>{t("appearance.look.sample.profile")}</b>
                  <span className="flex flex-col gap-1">
                    <span className="text-[0.86em] font-bold" style={{ color: T.muted }}>
                      {t("appearance.look.sample.reg")}
                    </span>
                    <span className="flex h-[2.5em] items-center px-2.5 font-mono" style={field}>
                      6543210
                    </span>
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-[0.86em] font-bold" style={{ color: T.muted }}>
                      {t("appearance.look.sample.created")}
                    </span>
                    <span className="flex h-[2.5em] items-center px-2.5" style={field}>
                      {day}
                    </span>
                  </span>
                  <span className="flex justify-between text-[0.86em]" style={{ color: T.muted }}>
                    <span>{t("appearance.look.sample.income")}</span>
                    <b style={{ color: T.text }}>₮ {group("12,450,000")}</b>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
