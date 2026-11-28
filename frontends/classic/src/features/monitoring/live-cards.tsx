"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Шууд мониторинг»: what is happening in this workspace now, as dark cards over the reports. Which cards there are
// is the server's answer (GET /monitoring/cards — the dashboards of the users' Grafana, deploy/grafana), and so is
// who may see which reach; a card's detail opens in Grafana, in a new window. No chart is drawn here.
// Nothing at all where the deployment has no users' Grafana, or this person no reach.

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { apiBase, request } from "@/shared/api/client";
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
type Answer = { scopes: string[]; scope?: string; range?: string; every: number; live: boolean; down: boolean; cards: LiveCard[] };

const RANGES = ["24h", "7d", "30d"] as const;
// On the card's own dark ground, in either theme: status is a word and a colour, never the colour alone.
const DOT: Record<Tone, string> = { ok: "bg-[#34c38f]", warn: "bg-[#f2b705]", bad: "bg-[#f0563f]", "": "bg-white/40" };
const EDGE: Record<Tone, string> = {
  ok: "border-t-[#34c38f]",
  warn: "border-t-[#f2b705]",
  bad: "border-t-[#f0563f]",
  "": "border-t-white/30",
};

export default function LiveCards() {
  const { t, locale } = useI18n();
  const [scope, setScope] = useState("");
  const [range, setRange] = useState<string>("24h");
  const [answer, setAnswer] = useState<Answer | null>(null);

  const load = useCallback(async () => {
    const query = new URLSearchParams({ range, ...(scope ? { scope } : {}) });
    // A refused or failed ask leaves the last answer standing; the poll waits it out.
    setAnswer(await request<Answer>(`/monitoring/cards?${query}`));
  }, [scope, range]);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);
  usePoll(load, (answer?.every ?? 30) * 1000, !!answer?.live);

  if (!answer?.live || answer.scopes.length === 0) return null;
  const number = new Intl.NumberFormat(locale === "en" ? "en-US" : "mn-MN");
  const open = (uid: string) =>
    `${apiBase()}/monitoring/open/${encodeURIComponent(uid)}?${new URLSearchParams({ scope: answer.scope ?? "", range })}`;

  return (
    <section aria-label={t("reports.live.title")} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">{t("reports.live.title")}</h2>
          <p className="text-sm text-muted">{t("reports.live.every", { n: answer.every })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {answer.scopes.length > 1 ? (
            <Segment
              label={t("reports.live.scope")}
              options={answer.scopes.map((s) => [s, t(`reports.live.scope.${s}`)])}
              value={answer.scope ?? ""}
              onChange={setScope}
            />
          ) : null}
          <Segment
            label={t("reports.live.range")}
            options={RANGES.map((r) => [r, t(`reports.live.range.${r}`)])}
            value={range}
            onChange={setRange}
          />
        </div>
      </div>
      {answer.cards.length === 0 ? (
        <p className="rounded-2xl bg-[#121417] p-5 text-sm text-white/80">{t(answer.down ? "reports.live.down" : "reports.live.none")}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {answer.cards.map((card) => (
            <li key={card.uid} className={cn("flex flex-col gap-4 rounded-2xl border-t-4 bg-[#121417] p-5 text-white", EDGE[card.tone])}>
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold text-white/70">
                  <span className={cn("h-2 w-2 rounded-full motion-safe:animate-pulse", DOT[card.tone])} aria-hidden />
                  {t("reports.live.badge")}
                  {card.tone ? <span>· {t(`reports.live.tone.${card.tone}`)}</span> : null}
                </p>
                <h3 className="mt-1 text-lg font-semibold">{card.title}</h3>
                <p className="text-sm text-white/70">{card.question}</p>
              </div>
              {answer.down ? (
                <p className="text-sm text-white/80">{t("reports.live.down")}</p>
              ) : (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                  {card.stats.map((stat) => (
                    <div key={stat.name}>
                      <dt className="flex items-center gap-1.5 text-xs text-white/70">
                        <span className={cn("h-1.5 w-1.5 rounded-full", DOT[stat.measured ? stat.tone : ""])} aria-hidden />
                        {stat.label}
                      </dt>
                      <dd className="text-sm">
                        {stat.measured && stat.value !== null ? (
                          <>
                            <span className="text-2xl font-semibold tabular-nums">{number.format(stat.value)}</span>
                            {stat.unit ? <span className="ml-1 text-white/70">{stat.unit}</span> : null}
                            {typeof stat.prev === "number" && stat.prev !== stat.value ? (
                              <span className="ml-2 text-xs text-white/70 tabular-nums">
                                {stat.value > stat.prev ? "↑" : "↓"} {number.format(Math.abs(stat.value - stat.prev))}
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-white/80">{stat.error ? t("reports.live.unread") : stat.note}</span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <a
                href={open(card.uid)}
                target="_blank"
                rel="noreferrer"
                className="mt-auto inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
              >
                {t("reports.live.open")}
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Segment({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<readonly [string, string]>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-full border border-line bg-surface p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className={cn(
            "min-h-11 rounded-full px-4 text-sm font-semibold",
            key === value ? "bg-accent text-white" : "text-muted hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
