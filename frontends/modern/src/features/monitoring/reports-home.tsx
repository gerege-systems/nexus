"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Тайлан ба мониторинг» (esign's, docs/FRONTEND_MODERN.md): one page, two kinds, told apart at a glance. Live
// monitoring — what is happening now — is a dark card: «ШУУД», an edge in the colour of its worst figure, its figures
// each with a dot, and «Grafana-д нээх» (in a new tab). A report — what happened over a time — is a white card with
// its window, and «Нээх» opens it in the one popup, never as a page to come back from. Which dark cards there are is
// the server's (GET /monitoring/cards, the users' Grafana); a reach this person may not have is not sent.

import "@/shared/i18n/apps/reports";
import React, { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { apiBase, request } from "@/shared/api/client";
import { keepTypedInput } from "@/shared/dialog";
import { usePoll } from "@/shared/hooks/use-poll";
import { useI18n } from "@/shared/i18n";

type Tone = "ok" | "warn" | "bad" | "";
type Stat = {
  name: string;
  label: string;
  unit: string;
  measured: boolean;
  value: number | null;
  prev?: number | null;
  tone: Tone;
  note?: string;
  error?: string;
};
type LiveCard = { uid: string; title: string; question: string; tone: Tone; stats: Stat[] };
type Answer = { scopes: string[]; scope?: string; every: number; live: boolean; down: boolean; cards: LiveCard[] };

export type HomeReport = { key: string; name: string; what: string; span: string; view: React.ReactNode };

const RANGES = ["24h", "7d", "30d"] as const;
/** The dark card's lights: lit on ink, in either theme (tokens.css). */
const DOT: Record<Tone, string> = { ok: "bg-[#34c38f]", warn: "bg-[var(--c-yellow)]", bad: "bg-[#f0563f]", "": "bg-white/40" };
const EDGE: Record<Tone, string> = {
  ok: "border-t-[#34c38f]",
  warn: "border-t-[var(--c-yellow)]",
  bad: "border-t-[#f0563f]",
  "": "border-t-[var(--c-yellow)]",
};

/** esign's segment: a grey track, the chosen one white, raised and bold. */
export function Segs({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 gap-1 rounded-[12px] bg-muted p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className={cn(
            "h-10 rounded-[9px] px-4 text-[length:var(--t-14)] whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            key === value
              ? "bg-surface font-extrabold text-foreground shadow-sm"
              : "font-semibold text-muted-foreground hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function ReportsHome({ reports }: { reports: HomeReport[] }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const path = usePathname() ?? "";
  const open = useSearchParams().get("r") ?? "";
  const [scope, setScope] = useState("");
  const [range, setRange] = useState<string>("24h");
  const [live, setLive] = useState<Answer | null>(null);
  const load = useCallback(async () => {
    const q = new URLSearchParams({ range, ...(scope ? { scope } : {}) });
    setLive(await request<Answer>(`/monitoring/cards?${q}`));
  }, [scope, range]);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);
  // Until the first answer comes (the server was restarting, the network dropped), keep asking: a failed first call
  // must not hide the live cards for the whole visit.
  usePoll(load, live ? live.every * 1000 : 5000, live === null || live.live);

  const number = new Intl.NumberFormat(locale === "en" ? "en-US" : "mn-MN");
  const scopes = live?.scopes ?? [];
  const at = live?.scope ?? scope;
  const report = reports.find((r) => r.key === open);
  const show = (key: string) => router.replace(key ? `${path}?r=${key}` : path, { scroll: false });
  const link = (uid: string) => `${apiBase()}/monitoring/open/${encodeURIComponent(uid)}?${new URLSearchParams({ scope: at, range })}`;

  return (
    <div data-three className="lg:px-5 lg:pb-5">
      <main
        aria-label={t("reports.home.title")}
        className="flex min-h-[calc(100dvh-92px)] flex-col gap-8 rounded-[var(--r-panel)] border-line bg-surface p-4 lg:border lg:p-6"
      >
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 text-[length:var(--t-20)] font-extrabold text-foreground">{t("reports.home.title")}</h1>
          {live?.live && scopes.length > 1 ? (
            <Segs
              label={t("reports.live.scope")}
              value={at}
              onChange={setScope}
              options={scopes.map((s) => [s, t(`reports.live.scope.${s}`)])}
            />
          ) : null}
        </header>

        {live?.live && (live.cards.length > 0 || live.down) ? (
          <section aria-label={t("reports.live.title")} className="flex flex-col gap-4">
            <header className="flex flex-wrap items-end justify-between gap-3">
              <span>
                <h2 className="m-0 text-[length:var(--t-16)] font-extrabold text-foreground">{t("reports.live.title")}</h2>
                <small className="text-[length:var(--t-12)] text-muted-foreground">{t("reports.home.live_sub", { n: live.every })}</small>
              </span>
              <Segs
                label={t("reports.live.range")}
                value={range}
                onChange={setRange}
                options={RANGES.map((r) => [r, t(`reports.live.range.${r}`)])}
              />
            </header>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,360px))] gap-4 max-sm:grid-cols-1">
              {(live.cards.length ? live.cards : [null]).map((card, i) => (
                <article
                  key={card?.uid ?? i}
                  className={cn(
                    "flex flex-col gap-3 rounded-[var(--r-card)] border-t-4 bg-[var(--c-ink)] p-4 text-white",
                    EDGE[live.down || !card ? "" : card.tone],
                  )}
                >
                  <header className="flex items-center justify-between text-[length:var(--t-12)]">
                    <span className="flex items-center gap-2 font-extrabold tracking-[0.06em] text-[var(--c-yellow)] uppercase">
                      <i aria-hidden className="size-2 rounded-full bg-[var(--c-yellow)] motion-safe:animate-pulse" />
                      {t("reports.live.badge")}
                    </span>
                    {at ? <small className="text-white/60">{t(`reports.live.scope.${at}`)}</small> : null}
                  </header>
                  {card ? (
                    <>
                      <h3 className="m-0 text-[length:var(--t-16)] font-extrabold text-white">{card.title}</h3>
                      <p className="m-0 text-[length:var(--t-12)] text-white/70">{card.question}</p>
                    </>
                  ) : null}
                  {live.down || !card ? (
                    <p className="m-0 text-[length:var(--t-14)] text-white/80">{t("reports.live.down")}</p>
                  ) : (
                    <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-3 p-0">
                      {card.stats.map((s) => {
                        const has = s.measured && s.value !== null;
                        return (
                          <li key={s.name} className="flex flex-col gap-0.5">
                            <small className="flex items-center gap-1.5 text-[length:var(--t-12)] font-bold text-white/85">
                              <i aria-hidden className={cn("size-2 rounded-full", DOT[s.measured ? s.tone : ""])} />
                              {s.label}
                            </small>
                            <span className="flex items-baseline gap-1.5">
                              {has ? (
                                <>
                                  <b className="text-[length:var(--t-20)] font-extrabold tabular-nums">{number.format(s.value!)}</b>
                                  <small className="text-[length:var(--t-12)] text-white/60">{s.unit}</small>
                                </>
                              ) : (
                                <b className="text-[length:var(--t-14)] text-white/80">{s.error ? t("reports.live.unread") : s.note}</b>
                              )}
                              {has && typeof s.prev === "number" && s.prev !== s.value ? (
                                <em className="ms-auto text-[length:var(--t-12)] text-white/60 not-italic tabular-nums">
                                  {s.value! > s.prev ? "↑" : "↓"} {number.format(Math.abs(s.value! - s.prev))}
                                </em>
                              ) : null}
                            </span>
                            {has && s.note ? <small className="text-[length:var(--t-12)] text-white/60">{s.note}</small> : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {card ? (
                    <a
                      href={link(card.uid)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-auto flex h-11 items-center justify-center gap-1.5 rounded-[var(--r-btn)] bg-white/10 text-[length:var(--t-14)] font-extrabold hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white [&>svg]:size-4"
                    >
                      {t("reports.live.open")}
                      <ArrowUpRight aria-hidden />
                    </a>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section aria-label={t("reports.home.reports")} className="flex flex-col gap-4">
          <header>
            <h2 className="m-0 text-[length:var(--t-16)] font-extrabold text-foreground">{t("reports.home.reports")}</h2>
            <small className="text-[length:var(--t-12)] text-muted-foreground">{t("reports.home.reports_sub")}</small>
          </header>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,260px))] gap-4 max-sm:grid-cols-1">
            {reports.map((r) => (
              <article key={r.key} className="flex flex-col gap-2 rounded-[var(--r-card)] border border-line bg-surface p-4">
                <header className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[length:var(--t-12)] font-extrabold tracking-[0.06em] text-muted-foreground uppercase [&>svg]:size-4">
                    <FileText aria-hidden />
                    {t("reports.home.badge")}
                  </span>
                  <em className="rounded-full bg-muted px-2.5 py-1 text-[length:var(--t-12)] font-extrabold text-foreground not-italic">
                    {r.span}
                  </em>
                </header>
                <h3 className="m-0 text-[length:var(--t-16)] font-extrabold text-foreground">{r.name}</h3>
                <p className="m-0 flex-1 text-[length:var(--t-12)] text-muted-foreground">{r.what}</p>
                <button
                  type="button"
                  onClick={() => show(r.key)}
                  className="mt-2 h-11 rounded-[var(--r-btn)] border border-line bg-surface text-[length:var(--t-14)] font-extrabold text-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {t("reports.home.open")}
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* A report opens in the one popup, never as a page to come back from. */}
      {report ? (
        <Dialog open onOpenChange={(o) => !o && show("")}>
          <DialogContent
            {...keepTypedInput()}
            showClose={false}
            className="flex max-h-[90dvh] w-[min(1200px,96vw)] max-w-none! flex-col gap-0 p-0"
          >
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
              <DialogTitle className="text-[length:var(--t-16)] font-extrabold">{report.name}</DialogTitle>
              <button
                type="button"
                aria-label={t("reports.home.close")}
                onClick={() => show("")}
                className="grid size-10 place-items-center rounded-full border border-line hover:bg-muted [&>svg]:size-4"
              >
                <X aria-hidden />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">{report.view}</div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
