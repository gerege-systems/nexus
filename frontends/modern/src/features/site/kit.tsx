"use client";

import { Fragment, type ReactNode } from "react";

/*
 * The design's parts, for the sections a deployment words itself
 * (capabilities, showcase, technology, architecture, platform, trust): the
 * same classes the converted artboards draw with, so a distribution's page
 * reads as this design.
 */

export function Section({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <section className="[padding:80px_20px_0] [scroll-margin-top:100px]" id={id}>
      <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">{children}</div>
    </section>
  );
}

export function SectionHead({ eyebrow, title, lede }: { eyebrow?: string; title: string; lede?: string }) {
  return (
    <div className="[display:flex] [flex-direction:column] [gap:14px] [max-width:760px]">
      {eyebrow ? (
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {eyebrow}
        </span>
      ) : null}
      <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">{title}</h2>
      {lede ? <p className="[margin:0] [font-size:16px] [color:#4a5272] [line-height:1.6]">{lede}</p> : null}
    </div>
  );
}

/** A grid of 2, 3 or 4 columns, two then one on smaller screens (site.css .lp-*). */
export function Grid({ columns, children }: { columns: 2 | 3 | 4; children: ReactNode }) {
  const cls = columns === 4 ? "lp-4" : columns === 3 ? "lp-3" : "lp-2";
  return (
    <div className={`${cls} [display:grid] [gap:14px]`} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {children}
    </div>
  );
}

/** The design's card: an accent rule, an icon in its tile, the title and the line under it. */
export function Card({
  icon,
  title,
  body,
  tag,
  accent = "var(--site-accent)",
}: {
  icon: string;
  title: string;
  body?: string;
  tag?: string;
  accent?: string;
}) {
  return (
    <div
      className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:24px_22px_22px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
      style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${accent} 7%, #ffffff) 0%, #ffffff 50%)` }}
    >
      <span className="[position:absolute] [left:0] [right:0] [top:0] [height:4px]" style={{ background: accent }} aria-hidden="true" />
      <div className="[display:flex] [justify-content:space-between] [align-items:flex-start] [gap:10px]">
        <span
          className="[width:48px] [height:48px] [flex:none] [border-radius:15px] [display:flex] [align-items:center] [justify-content:center]"
          style={{
            background: `color-mix(in srgb, ${accent} 10%, #ffffff)`,
            border: `1px solid color-mix(in srgb, ${accent} 22%, #ffffff)`,
            color: accent,
          }}
        >
          <Icon d={icon} size={21} />
        </span>
        {tag ? (
          <code
            className="[min-width:0] [text-align:right] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [padding:3px_8px] [border-radius:6px]"
            style={{ color: accent, background: `color-mix(in srgb, ${accent} 10%, #ffffff)` }}
          >
            {/* A narrow card breaks a host after a dot, never inside a label. */}
            {tag.split(".").map((part, i) => (
              <Fragment key={i}>
                {i > 0 ? (
                  <>
                    .<wbr />
                  </>
                ) : null}
                {part}
              </Fragment>
            ))}
          </code>
        ) : null}
      </div>
      <div className="[display:flex] [flex-direction:column] [gap:8px]">
        <b className="[font-size:19px] [font-weight:800] [letter-spacing:-0.02em]">{title}</b>
        {body ? <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">{body}</span> : null}
      </div>
    </div>
  );
}

/** The design's check list, in a soft panel. */
export function Checks({ items }: { items: string[] }) {
  return (
    <div className="[display:flex] [flex-direction:column] [gap:10px] [padding:20px] [border-radius:22px] [background:#ffffff] [border:1px_solid_#e6eaf5]">
      {items.map((item) => (
        <span key={item} className="[display:flex] [gap:10px] [font-size:14.5px] [color:#2b3664] [line-height:1.5]">
          <span
            className="[width:20px] [height:20px] [flex:none] [margin-top:1px] [border-radius:7px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            ✓
          </span>
          {item}
        </span>
      ))}
    </div>
  );
}

export function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

/** Lucide-style strokes the sections pick from. */
export const ICONS = {
  bolt: "M13 2 3 14h9l-1 8 10-12h-9l1-8z",
  key: "M15 7a4 4 0 1 1-3.9 4.9L3 20M7 16l2 2M10 13l2 2",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4",
  layers: "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  phone: "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2",
  lock: "M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3",
  route: "M6 3v12a3 3 0 0 0 3 3h9M15 15l3 3-3 3",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20",
  chart: "M3 3v18h18M7 15l4-4 3 3 6-6",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
  box: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  sign: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  building: "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20",
  database: "M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5",
  backup: "M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5",
  doc: "M4 4h16v16H4zM8 9h8M8 13h8M8 17h5",
  console: "M3 4h18v16H3zM9 4v16",
  code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
} as const;
