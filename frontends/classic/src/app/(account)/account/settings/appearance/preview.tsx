"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Харагдах байдал»'s preview (./page): the workspace in miniature, drawn from the draft.

import { Gauge, LayoutGrid, Plug, ShieldCheck, Store } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { ColorMode, LOOK_ACCENTS, Look } from "@/shell/theme";
import { useI18n, type TranslationKey } from "@/shared/i18n";

/** A look being chosen, its colour mode with it. */
export type Draft = Look & { mode: ColorMode };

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
export function Preview({ draft, className }: { draft: Draft; className?: string }) {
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
