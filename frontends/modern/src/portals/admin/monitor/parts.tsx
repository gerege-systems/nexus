"use client";

/**
 * The monitoring app's parts: the window picker (in the address, so a link
 * says what it shows), reading named series and the health overview a minute
 * apart, and a chart card in the console's card language.
 */

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { LineChart, type ChartSeries } from "@/components/ui/line-chart";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { cp, type Overview, type Series, type SeriesAnswer, type SeriesName, type SeriesRange } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { usePoll } from "@/shared/hooks/use-poll";
import { useUrlState } from "@/shared/hooks/url-state";

export const RANGES: SeriesRange[] = ["15m", "1h", "6h", "24h", "7d"];
// Fixed order, never cycled (./monitor.css): a line keeps its colour
// whichever others are on the chart.
const COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)", "var(--series-6)"];
const REFRESH = 60_000;

/** A page that reads the window from the address: useSearchParams wants a boundary. */
export function MonitorPage({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}>{children}</Suspense>;
}

export function useRange(): [SeriesRange, (range: SeriesRange) => void] {
  const [state, setState] = useUrlState({ range: "1h" });
  const range = (RANGES as string[]).includes(state.range) ? (state.range as SeriesRange) : "1h";
  return [range, (next) => setState({ range: next })];
}

/** The named series over the window, read again a minute apart. */
export function useSeries(names: SeriesName[], range: SeriesRange) {
  const { t } = useI18n();
  const [answer, setAnswer] = useState<SeriesAnswer | null>(null);
  const [failure, setFailure] = useState("");
  const key = names.join(",");
  const load = useCallback(async () => {
    try {
      setAnswer(await cp.series(key.split(",") as SeriesName[], range));
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [key, range, t]);
  useEffect(() => {
    setAnswer(null);
    void load();
  }, [load]);
  // Not while the tab is hidden (src/shared/hooks/use-poll).
  usePoll(load, REFRESH);
  const pick = (name: SeriesName) => answer?.series.find((series) => series.name === name);
  return { answer, failure, pick };
}

/** The health overview (current figures and alerts), a minute apart. */
export function useHealth() {
  const { t } = useI18n();
  const [health, setHealth] = useState<Overview | null>(null);
  const [failure, setFailure] = useState("");
  const load = useCallback(async () => {
    try {
      setHealth(await cp.health());
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);
  useEffect(() => {
    void load();
  }, [load]);
  usePoll(load, REFRESH);
  return { health, failure };
}

/** The page's heading, with the window picker at its end. */
export function MonitorHead({
  title,
  hint,
  range,
  onRange,
}: {
  title: string;
  hint?: string;
  range?: SeriesRange;
  onRange?: (range: SeriesRange) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-start gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      {range && onRange && (
        <div role="group" aria-label={t("cp.monitor.range")} className="flex gap-1 rounded-full border border-line bg-surface p-1">
          {RANGES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => onRange(value)}
              className={cn(
                "h-8 rounded-full px-3 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
                range === value
                  ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                  : "font-semibold text-muted hover:bg-background-muted",
              )}
            >
              {value}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Where the monitoring stack is not configured, or the answer failed: said, not drawn as zero. */
export function MonitorNotice({ failure, monitoring }: { failure?: string; monitoring?: boolean }) {
  const { t } = useI18n();
  if (failure)
    return (
      <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
        {failure}
      </p>
    );
  if (monitoring === false)
    return <p className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-foreground">{t("cp.message.no_monitoring")}</p>;
  return null;
}

function clock(at: number, range: SeriesRange): string {
  const date = new Date(at * 1000);
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return range === "7d" ? `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, "0")} ${time}` : time;
}

/**
 * One series as a card: its title, the latest value, and the line (one per
 * label, with a legend once there are two). Unmeasured, it says so.
 */
export function ChartCard({
  title,
  series,
  range,
  format,
  className,
}: {
  title: string;
  series?: Series;
  range: SeriesRange;
  format: (value: number) => string;
  className?: string;
}) {
  const { t } = useI18n();
  const lines: ChartSeries[] = (series?.lines ?? []).map((line) => ({
    name: line.label || title,
    data: line.points.map(([at, value]) => ({ x: clock(at, range), y: value })),
  }));
  const single = lines.length === 1 ? series!.lines[0] : undefined;
  const latest = single?.points.at(-1)?.[1];
  const state = !series ? "loading" : series.error ? "error" : !series.measured ? "empty" : undefined;
  return (
    <section className={cn("flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-card p-5", className)} aria-label={title}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-bold text-foreground">{title}</h2>
        {latest !== undefined && <span className="text-xl font-bold text-foreground tabular-nums">{format(latest)}</span>}
        {series && !series.measured && !series.error && (
          <span className="text-xs font-semibold text-subtle">{t("cp.state.unmeasured")}</span>
        )}
      </div>
      {lines.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground-muted" aria-label={t("cp.monitor.legend")}>
          {lines.map((line, index) => (
            <li key={line.name} className="flex items-center gap-1.5">
              <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
              {line.name} <b className="font-semibold text-foreground tabular-nums">{format(line.data.at(-1)?.y ?? 0)}</b>
            </li>
          ))}
        </ul>
      )}
      {/* Keyed by state: the library measures its width once, on mount, and
          while loading it has nothing to measure — it would keep its 600px
          default on a wider card. */}
      <LineChart
        key={state ?? "drawn"}
        series={lines}
        colors={COLORS}
        height={180}
        state={state}
        aria-label={title}
        showTableToggle
        labels={{ point: (name, x, y) => `${name ?? title} · ${x} · ${format(y)}` }}
      />
    </section>
  );
}

/** One current figure, as the console's v2 health page draws it. */
export function Figure({ label, value, note, bad }: { label: string; value: React.ReactNode; note?: string; bad?: boolean }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-card px-5 py-[18px]">
      <span className="flex items-center justify-between gap-2 text-[13px] font-semibold text-foreground-muted">
        {label}
        {note && <small className="text-[11px] font-medium text-foreground-subtle">{note}</small>}
      </span>
      <span className={cn("text-[30px] leading-[1.1] font-bold tracking-[-0.03em] tabular-nums", bad ? "text-danger" : "text-foreground")}>
        {value}
      </span>
    </div>
  );
}

export const asPercent = (value: number) => `${value.toFixed(1)}%`;
export const asRatio = (value: number) => `${(value * 100).toFixed(2)}%`;
export const asRate = (value: number) => value.toFixed(value < 10 ? 2 : 1);
export const asSeconds = (value: number) => (value >= 1 ? `${value.toFixed(2)} s` : `${Math.round(value * 1000)} ms`);
