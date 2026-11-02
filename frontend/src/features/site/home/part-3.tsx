"use client";

import { useT } from "../t";
// Part 3 of the Home design artboard (landing/Home.dc.html).
export default function Part3() {
  const t = useT();
  return (
    <>
      <div className="[display:flex] [justify-content:space-between] [align-items:center] [gap:12px] [flex-wrap:wrap]">
        <div className="[display:flex] [align-items:center] [gap:12px]">
          <span className="[width:42px] [height:42px] [border-radius:13px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 3v12a3 3 0 0 0 3 3h9M15 15l3 3-3 3M6 3a3 3 0 1 1 0 6" />
            </svg>
          </span>
          <b className="[font-size:21px] [font-weight:800] [letter-spacing:-0.02em]">{t("Хүсэлт бүр нэг замаар")}</b>
        </div>
        <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#2b3664] [background:#eceff7] [padding:3px_8px] [border-radius:6px]">
          {t("cmd/api · нэг процесс")}
        </code>
      </div>
      <span className="[display:flex] [align-items:center] [gap:8px] [font-size:11.5px] [font-weight:800] [letter-spacing:0.1em] [color:#5f6989]">
        <span className="[width:24px] [height:24px] [border-radius:8px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [font-family:var(--font-landing-mono)] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]">
          {"1"}
        </span>
        <span className="[color:var(--site-accent)]">{"MIDDLEWARE"}</span>
      </span>
      <div className="[position:relative] [padding:16px_14px] [border-radius:20px] [background:linear-gradient(90deg,_#f3f7ff,_#faf5ff_50%,_#fff7f0)] [border:1px_solid_#e6eaf5]">
        <span
          className="lp-7-line [position:absolute] [left:7%] [right:7%] [top:37px] [height:3px] [border-radius:2px] [background:linear-gradient(90deg,_#5a95f0,_#a78bfa,_#22d3ee,_#3cc4ad,_#f5b544,_#f472b6,_#ec7a68)] [opacity:0.55]"
          aria-hidden="true"
        />
        <div className="lp-7 [position:relative] [display:grid] [grid-template-columns:repeat(7,_minmax(0,_1fr))] [gap:8px]">
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
            <span className="[position:relative] [width:50px] [height:50px] [border-radius:16px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_transparent] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 7h16M4 12h16M4 17h10" />
              </svg>
              <span className="[position:absolute] [right:-7px] [top:-7px] [width:18px] [height:18px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:9.5px] [font-weight:600] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
                {"1"}
              </span>
            </span>
            <b className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#0f1a4a] [line-height:1.35]">
              {"RequestID"}
            </b>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
            <span className="[position:relative] [width:50px] [height:50px] [border-radius:16px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_transparent] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 3v12a3 3 0 0 0 3 3h9M15 15l3 3-3 3M6 3a3 3 0 1 1 0 6" />
              </svg>
              <span className="[position:absolute] [right:-7px] [top:-7px] [width:18px] [height:18px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:9.5px] [font-weight:600] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
                {"2"}
              </span>
            </span>
            <b className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#0f1a4a] [line-height:1.35]">
              {"Tracing"}
            </b>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
            <span className="[position:relative] [width:50px] [height:50px] [border-radius:16px] [background:color-mix(in_srgb,_#0e7490_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0e7490_22%,_#ffffff)] [color:#0e7490] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_transparent] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5" />
              </svg>
              <span className="[position:absolute] [right:-7px] [top:-7px] [width:18px] [height:18px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:9.5px] [font-weight:600] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
                {"3"}
              </span>
            </span>
            <b className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#0f1a4a] [line-height:1.35]">
              {"Logger"}
            </b>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
            <span className="[position:relative] [width:50px] [height:50px] [border-radius:16px] [background:color-mix(in_srgb,_#0f9e8a_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0f9e8a_22%,_#ffffff)] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_transparent] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />
              </svg>
              <span className="[position:absolute] [right:-7px] [top:-7px] [width:18px] [height:18px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:9.5px] [font-weight:600] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
                {"4"}
              </span>
            </span>
            <b className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#0f1a4a] [line-height:1.35]">
              {"Recovery"}
            </b>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
            <span className="[position:relative] [width:50px] [height:50px] [border-radius:16px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_transparent] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4" />
              </svg>
              <span className="[position:absolute] [right:-7px] [top:-7px] [width:18px] [height:18px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:9.5px] [font-weight:600] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
                {"5"}
              </span>
            </span>
            <b className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#0f1a4a] [line-height:1.35]">
              {"LoadShedder · 1000"}
            </b>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
            <span className="[position:relative] [width:50px] [height:50px] [border-radius:16px] [background:color-mix(in_srgb,_#be185d_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#be185d_22%,_#ffffff)] [color:#be185d] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_transparent] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
              </svg>
              <span className="[position:absolute] [right:-7px] [top:-7px] [width:18px] [height:18px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:9.5px] [font-weight:600] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
                {"6"}
              </span>
            </span>
            <b className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#0f1a4a] [line-height:1.35]">
              {"Metrics"}
            </b>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
            <span className="[position:relative] [width:50px] [height:50px] [border-radius:16px] [background:color-mix(in_srgb,_#d4442f_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#d4442f_22%,_#ffffff)] [color:#d4442f] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_transparent] [box-shadow:none]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <span className="[position:absolute] [right:-7px] [top:-7px] [width:18px] [height:18px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:9.5px] [font-weight:600] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
                {"7"}
              </span>
            </span>
            <b className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#0f1a4a] [line-height:1.35]">
              {"SecurityHeaders · CORS · CSRF"}
            </b>
          </div>
        </div>
      </div>
      <svg className="[display:block]" aria-hidden="true" width="100%" height="40" viewBox="0 0 600 40" preserveAspectRatio="none">
        <path
          d="M300 0 V14 Q300 20 290 20 H110 Q100 20 100 30 V40 M300 14 V40 M300 20 H490 Q500 20 500 30 V40"
          fill="none"
          stroke="#a78bfa"
          strokeWidth="2"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="[display:flex] [align-items:center] [gap:8px] [font-size:11.5px] [font-weight:800] [letter-spacing:0.1em] [color:#5f6989]">
        <span className="[width:24px] [height:24px] [border-radius:8px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [font-family:var(--font-landing-mono)] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]">
          {"2"}
        </span>
        <span className="[color:#7c5ce6]">{t("УРСГАЛ")}</span>
      </span>
    </>
  );
}
