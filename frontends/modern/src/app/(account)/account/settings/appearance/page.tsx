"use client";

import React, { useEffect, useState } from "react";
import { Accessibility, Calendar, Columns2, Palette, PanelsTopLeft, RectangleHorizontal, Type, Paintbrush } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { DEFAULT_LOOK, LOOK_ACCENTS, LookAccent, useTheme } from "@/shell/theme";
import { TranslationKey, useI18n } from "@/shared/i18n";
import { BoardSide, useBoardSide } from "@/shared/board-side";
import { UiSwitch } from "@/shell/ui-switch";
import { Preview, type Draft } from "./preview";

/**
 * «Харагдах байдал»: the colour mode and everything the shell and the work
 * area are drawn with — colours, type, buttons and fields, cards and tabs, the
 * menu, accessibility, and how dates and numbers are written — by category,
 * against a preview of the workspace. The choices are a draft until saved;
 * saved, they are this browser's (src/shell/theme.tsx applyLook, src/shared/datetime).
 */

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
type Category = { id: string; icon: React.ReactNode; rows: Row[]; presets?: boolean };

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
  // In the board on a computer: the right column to put the category's controls in (shared/board-side).
  const slot = useBoardSide();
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
    theme.updateTheme({ look, fs: look.fs, mode, accent: "", density: look.density === "tight" ? "compact" : "comfortable" });
    setTouched(false);
    toast({ title: t("appearance.look.saved"), variant: "success" });
  }

  // The chosen category's controls: its presets, then its rows.
  const editor = (
    <>
      {current.presets && <UiSwitch />}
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
    </>
  );

  return (
    <div className="flex w-full flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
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

      <div
        className={cn(
          "grid grid-cols-1 items-start gap-4 lg:grid-cols-[200px_minmax(0,1fr)]",
          !slot && "2xl:grid-cols-[200px_380px_minmax(0,1fr)]",
        )}
      >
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

        {/* In the board the chosen category's controls are the right panel, the preview takes their place. */}
        {slot ? (
          <BoardSide
            title={t(`appearance.look.cat.${current.id}` as TranslationKey)}
            sub={t(`appearance.look.cat.${current.id}_hint` as TranslationKey)}
          >
            {editor}
          </BoardSide>
        ) : (
          <section className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-[18px]">
            <span className="flex flex-col gap-1">
              <h2 className="text-base font-bold text-foreground">{t(`appearance.look.cat.${current.id}` as TranslationKey)}</h2>
              <span className="text-xs leading-normal text-subtle">{t(`appearance.look.cat.${current.id}_hint` as TranslationKey)}</span>
            </span>
            {editor}
          </section>
        )}

        <Preview draft={draft} className={slot ? undefined : "lg:col-span-2 2xl:col-span-1"} />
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
