"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { formatString, uiStrings } from "@/components/ui/strings";

// Not shadcn's `chart` (a Recharts wrapper): the former gerege-ui library's own SVG line chart, kept with its
// API — `data` or `series`, `colors`, `height`, `width`, `caption`/`aria-label`/`title`, `grid`,
// `showAxis`, `tableFallback` (an sr-only data table), `showTableToggle`, `state`
// (loading | empty | error) and `labels`. Each series is a keyboard-focusable group (arrows move
// between points, announced).
type ChartPoint = { x: string | number; y: number | null };
type ChartSeries = { name?: string; data: ChartPoint[] };
type ChartState = "loading" | "empty" | "error";
type ChartLabels = {
  summary: (s: {
    name: string;
    count: number;
    min: number;
    max: number;
    lastX: string | number | undefined;
    lastY: number | undefined;
  }) => string;
  point: (name: string | undefined, x: string | number, y: number) => string;
  series: (name: string, count: number) => string;
};

type LineChartProps = {
  data?: ChartPoint[];
  series?: ChartSeries[];
  colors?: string[];
  height?: number;
  width?: number | string;
  caption?: React.ReactNode;
  "aria-label"?: string;
  title?: string;
  grid?: boolean;
  showAxis?: boolean;
  tableFallback?: boolean;
  showTableToggle?: boolean;
  state?: ChartState;
  labels?: Partial<ChartLabels>;
  className?: string;
};

const words = uiStrings.chart;

const localLabels: ChartLabels = {
  summary: ({ name, count, min, max, lastX, lastY }) => formatString(words.summary, { name, count, min, max, x: lastX, y: lastY }),
  point: (name, x, y) => (name ? `${name} — ` : "") + formatString(words.point, { x, y }),
  series: (name, count) => formatString(words.seriesNav, { name, count }),
};

const DEFAULT_CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)"];
const FALLBACK_WIDTH = 600;
const PAD = 6;
const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

const isNumber = (v: unknown): v is number => typeof v === "number";

function useWidth() {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = React.useState(0);
  useIsoLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(node.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, width: width || FALLBACK_WIDTH };
}

function abbreviateNumber(n: number): string {
  const abs = Math.abs(n);
  const short = (v: number, suffix: string) => `${(Math.round(v * 10) / 10).toString()}${suffix}`;
  if (abs >= 1e9) return short(n / 1e9, "B");
  if (abs >= 1e6) return short(n / 1e6, "M");
  if (abs >= 1e3) return short(n / 1e3, "K");
  return Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toString();
}

function niceStep(raw: number) {
  if (raw <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const f = raw / magnitude;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * magnitude;
}

function niceTicks(min: number, max: number, maxTicks = 5) {
  if (max === min) max = min + 1;
  const step = niceStep((max - min) / Math.max(1, maxTicks - 1));
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = hi; v >= lo - step / 2; v -= step) ticks.push(Number(v.toFixed(10)));
  return { min: lo, max: hi, ticks };
}

function domain(all: ChartSeries[]) {
  const ys = all.flatMap((s) => s.data.map((p) => p.y).filter(isNumber));
  const lo = Math.min(0, ...ys);
  const hi = Math.max(...ys, 1);
  const { min, max, ticks } = niceTicks(Number.isFinite(lo) ? lo : 0, hi === -Infinity ? 1 : hi);
  return { min, range: max - min || 1, ticks };
}

function scales(count: number, width: number, height: number, min: number, range: number) {
  const w = width - PAD * 2;
  const h = height - PAD * 2;
  return {
    sx: (i: number) => (count <= 1 ? PAD + w / 2 : PAD + (i / (count - 1)) * w),
    sy: (v: number) => PAD + h - ((v - min) / range) * h,
  };
}

type Pt = [number, number];

function smoothPath(pts: Pt[]) {
  if (pts.length === 0) return "";
  if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Runs of consecutive non-null points (a null breaks the line). */
function runs(data: ChartPoint[], sx: (i: number) => number, sy: (v: number) => number) {
  const out: Pt[][] = [];
  let run: Pt[] = [];
  data.forEach((p, i) => {
    if (isNumber(p.y)) run.push([sx(i), sy(p.y)]);
    else if (run.length) {
      out.push(run);
      run = [];
    }
  });
  if (run.length) out.push(run);
  return out;
}

const seriesName = (s: ChartSeries, i: number) => s.name ?? formatString(words.series, { n: i + 1 });

function describe(all: ChartSeries[], labels: ChartLabels) {
  return all
    .map((s, i) => {
      const ys = s.data.map((p) => p.y).filter(isNumber);
      const name = seriesName(s, i);
      if (!ys.length) return `${name}: ${words.noData}`;
      const last = [...s.data].reverse().find((p) => isNumber(p.y));
      return labels.summary({
        name,
        count: ys.length,
        min: Math.min(...ys),
        max: Math.max(...ys),
        lastX: last?.x,
        lastY: last?.y ?? undefined,
      });
    })
    .join(". ");
}

function useSeriesFocus(all: ChartSeries[], labels: ChartLabels) {
  const [active, setActive] = React.useState<{ series: number; index: number } | null>(null);
  const [announcement, setAnnouncement] = React.useState("");
  const select = React.useCallback(
    (si: number, pi: number) => {
      const s = all[si];
      const p = s?.data[pi];
      if (!p || !isNumber(p.y)) return;
      setActive({ series: si, index: pi });
      setAnnouncement(labels.point(s.name, p.x, p.y));
    },
    [all, labels],
  );
  const valid = (si: number) => all[si].data.map((p, i) => (isNumber(p.y) ? i : -1)).filter((i) => i >= 0);
  const seriesProps = (si: number): React.SVGProps<SVGGElement> & { "data-chart-series": boolean } => ({
    tabIndex: 0,
    role: "group",
    "aria-label": labels.series(seriesName(all[si], si), valid(si).length),
    // Focus ring from theme.css `[data-chart-series]:focus-visible` (an outline; box-shadow rings do not paint on <g>).
    "data-chart-series": true,
    className: "[&:focus-visible_[data-active]]:stroke-[var(--ring)] [&:focus-visible_[data-active]]:stroke-[3px]",
    onFocus: () => {
      const v = valid(si);
      if (v.length) select(si, active?.series === si ? active.index : v[v.length - 1]);
    },
    onBlur: () => {
      setActive(null);
      setAnnouncement("");
    },
    onKeyDown: (event) => {
      const v = valid(si);
      if (!v.length) return;
      const at = active?.series === si ? v.indexOf(active.index) : v.length - 1;
      let next = at;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") next = Math.min(v.length - 1, at + 1);
      else if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = Math.max(0, at - 1);
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = v.length - 1;
      else return;
      event.preventDefault();
      select(si, v[next]);
    },
  });
  return { active, announcement, seriesProps };
}

function DataTable({ id, all, name, visible }: { id: string; all: ChartSeries[]; name?: string; visible: boolean }) {
  const longest = Math.max(...all.map((s) => s.data.length));
  const rows = all.find((s) => s.data.length === longest)?.data ?? [];
  const head = cn(visible && "border-b py-1 pr-3 font-medium");
  const table = (
    <table id={id} data-chart-table className={cn(visible && "tabular text-muted-foreground mt-2 w-full text-left text-xs")}>
      <caption className={cn(visible && "text-muted-foreground pb-1 text-left")}>
        {formatString(words.tableCaption, { name: name ?? "" }).trim()}
      </caption>
      <thead>
        <tr>
          <th scope="col" className={head}>
            x
          </th>
          {all.map((s, i) => (
            <th key={i} scope="col" className={head}>
              {seriesName(s, i)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((p, r) => (
          <tr key={r}>
            <th scope="row" className={cn(visible && "py-0.5 pr-3 font-normal")}>
              {String(p.x)}
            </th>
            {all.map((s, i) => {
              const y = s.data[r]?.y;
              return (
                <td key={i} className={cn(visible && "py-0.5 pr-3")}>
                  {isNumber(y) ? String(y) : "—"}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return visible ? table : <div className="sr-only">{table}</div>;
}

function LineChart({
  data,
  series,
  colors = DEFAULT_CHART_COLORS,
  height = 160,
  width = "100%",
  caption,
  "aria-label": ariaLabel,
  title,
  grid = true,
  showAxis = true,
  tableFallback = true,
  showTableToggle,
  state,
  labels: labelsProp,
  className,
}: LineChartProps) {
  const labels = React.useMemo(() => ({ ...localLabels, ...labelsProp }), [labelsProp]);
  const all = React.useMemo(() => (series && series.length ? series : [{ data: data ?? [] }]), [series, data]);
  const { min, range, ticks } = domain(all);
  const longest = Math.max(...all.map((s) => s.data.length));
  const first = all[0].data;
  const uid = React.useId().replace(/:/g, "");
  const captionId = `chart-cap-${uid}`;
  const titleId = `chart-title-${uid}`;
  const descId = `chart-desc-${uid}`;
  const tableId = `chart-table-${uid}`;
  const name = ariaLabel ?? title;
  const [tableShown, setTableShown] = React.useState(false);
  const { ref, width: measured } = useWidth();
  const { active, announcement, seriesProps } = useSeriesFocus(all, labels);
  const withTable = (tableFallback || tableShown) && !state;

  const placeholder =
    state === "loading" ? (
      <div role="status" aria-label={words.loading} style={{ height }} className="w-full">
        <Skeleton style={{ height }} className="w-full" />
        <span className="sr-only">{words.loading}</span>
      </div>
    ) : state ? (
      <div
        role={state === "error" ? "alert" : "status"}
        style={{ height }}
        className="text-muted-foreground flex w-full items-center justify-center text-sm"
      >
        {state === "error" ? words.error : words.empty}
      </div>
    ) : null;

  const { sx, sy } = scales(longest, measured, height, min, range);
  const baseline = sy(Math.max(min, 0));

  return (
    <figure className={cn("flex flex-col gap-1.5", className)} style={{ width }}>
      {caption && (
        <figcaption id={captionId} className="text-muted-foreground text-xs">
          {caption}
        </figcaption>
      )}
      {placeholder ?? (
        <>
          <div className="flex">
            {showAxis && (
              <div
                aria-hidden
                className="tabular text-muted-foreground pointer-events-none flex shrink-0 flex-col justify-between py-1.5 pr-1.5 text-right text-xs"
              >
                {ticks.map((t, i) => (
                  <span key={i} className="leading-none">
                    {abbreviateNumber(t)}
                  </span>
                ))}
              </div>
            )}
            <div ref={ref} className="min-w-0 flex-1">
              <svg
                data-slot="chart"
                viewBox={`0 0 ${measured} ${height}`}
                width={measured}
                height={height}
                role="group"
                aria-labelledby={caption ? captionId : name ? titleId : undefined}
                aria-describedby={descId}
                className="block max-w-full overflow-visible"
              >
                {name && <title id={titleId}>{name}</title>}
                <desc id={descId}>{describe(all, labels)}</desc>
                {grid && (
                  <g aria-hidden>
                    {Array.from({ length: Math.max(1, ticks.length - 1) + 1 }, (_, i) => {
                      const y = PAD + (i / Math.max(1, ticks.length - 1)) * (height - PAD * 2);
                      return <line key={i} x1={0} x2={measured} y1={y} y2={y} stroke="var(--color-border)" strokeWidth={1} opacity={0.6} />;
                    })}
                  </g>
                )}
                {all.map((s, si) => {
                  const color = colors[si % colors.length];
                  const parts = runs(s.data, sx, sy);
                  const line = parts.map(smoothPath).join(" ");
                  const area = parts
                    .map(
                      (run) =>
                        `${smoothPath(run)} L${run[run.length - 1][0].toFixed(1)},${baseline.toFixed(1)} L${run[0][0].toFixed(1)},${baseline.toFixed(1)} Z`,
                    )
                    .join(" ");
                  const lastIndex = s.data.map((p) => isNumber(p.y)).lastIndexOf(true);
                  return (
                    <g key={si} {...seriesProps(si)}>
                      {area && <path d={area} fill={color} fillOpacity={0.08} />}
                      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      {s.data.map((p, pi) =>
                        isNumber(p.y) ? (
                          <circle
                            key={pi}
                            cx={sx(pi)}
                            cy={sy(p.y)}
                            r={3.5}
                            fill={color}
                            data-active={(active?.series === si && active.index === pi) || undefined}
                            className={cn(
                              pi !== lastIndex && !(active?.series === si && active.index === pi) && "opacity-0 hover:opacity-100",
                            )}
                          >
                            <title>{labels.point(s.name, p.x, p.y)}</title>
                          </circle>
                        ) : null,
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
          {showAxis && first[0] && (
            <div aria-hidden className="text-muted-foreground flex justify-between text-xs">
              <span>{String(first[0].x)}</span>
              {first.length > 1 && <span>{String(first[first.length - 1].x)}</span>}
            </div>
          )}
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {announcement}
          </span>
        </>
      )}
      {showTableToggle && !state && (
        <button
          type="button"
          onClick={() => setTableShown((v) => !v)}
          aria-expanded={tableShown}
          aria-controls={withTable ? tableId : undefined}
          className={cn(
            "text-muted-foreground hover:text-foreground self-start rounded-sm text-xs underline-offset-2 outline-hidden hover:underline",
            // Text-sized: the 24×24 target (WCAG 2.5.8) is an invisible centred hit area.
            'relative before:absolute before:top-1/2 before:left-1/2 before:size-[max(100%,1.5rem)] before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""]',
            "focus-visible:ring-[3px] focus-visible:ring-ring/50",
          )}
        >
          {tableShown ? words.hideTable : words.viewAsTable}
        </button>
      )}
      {withTable && (
        <DataTable id={tableId} all={all} name={name ?? (typeof caption === "string" ? caption : undefined)} visible={tableShown} />
      )}
    </figure>
  );
}

export {
  DEFAULT_CHART_COLORS,
  LineChart,
  abbreviateNumber,
  niceTicks,
  type ChartLabels,
  type ChartPoint,
  type ChartSeries,
  type ChartState,
  type LineChartProps,
  type LineChartProps as ChartProps,
};
