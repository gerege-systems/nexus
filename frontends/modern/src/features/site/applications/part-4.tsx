"use client";

import { useT } from "../t";
// Part 4 of the Applications design artboard (landing/Apps.dc.html).
export default function Part4() {
  const t = useT();
  return (
    <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:28px] [padding:24px] [display:flex] [flex-direction:column] [gap:16px]">
      <b className="[display:flex] [align-items:center] [gap:8px] [font-size:12px] [letter-spacing:0.1em] [color:var(--site-accent)]">
        <span className="[width:8px] [height:8px] [border-radius:50%] [background:var(--site-accent)]" />
        {t("КАТАЛОГООС СУУЛГАЛТ ХҮРТЭЛ")}
      </b>
      <div className="[position:relative]">
        <span
          className="lp-7-line [position:absolute] [left:12%] [right:12%] [top:27px] [height:3px] [border-radius:2px] [background:linear-gradient(90deg,_#5a95f0,_#3cc4ad,_#a78bfa,_#f5b544)] [opacity:0.6]"
          aria-hidden="true"
        />
        <div className="lp-4 [position:relative] [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:12px]">
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[position:relative] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none] [outline:6px_solid_#ffffff]">
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 8l-5 4 5 4M16 8l5 4-5 4" />
              </svg>
              <span className="[position:absolute] [right:-8px] [top:-8px] [width:22px] [height:22px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:11px] [font-weight:800] [display:flex] [align-items:center] [justify-content:center]">
                {"1"}
              </span>
            </span>
            <div className="[width:100%] [box-sizing:border-box] [padding:12px_10px] [border-radius:14px] [background:var(--site-tint)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_18%,_#ffffff)] [display:flex] [flex-direction:column] [gap:4px]">
              <b className="[font-size:14.5px] [font-weight:800] [color:var(--site-accent)]">{t("Go модуль")}</b>
              <span className="[font-size:12px] [color:#4a5272]">{t("Distribution репод")}</span>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[position:relative] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#0f9e8a_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0f9e8a_22%,_#ffffff)] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none] [outline:6px_solid_#ffffff]">
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
              </svg>
              <span className="[position:absolute] [right:-8px] [top:-8px] [width:22px] [height:22px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:11px] [font-weight:800] [display:flex] [align-items:center] [justify-content:center]">
                {"2"}
              </span>
            </span>
            <div className="[width:100%] [box-sizing:border-box] [padding:12px_10px] [border-radius:14px] [background:#eaf8f4] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_18%,_#ffffff)] [display:flex] [flex-direction:column] [gap:4px]">
              <b className="[font-size:14.5px] [font-weight:800] [color:#0b7a6b]">{t("Ed25519 гарын үсэг")}</b>
              <span className="[font-size:12px] [color:#4a5272]">{t("Алсын каталог баталгаатай")}</span>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[position:relative] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none] [outline:6px_solid_#ffffff]">
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />
              </svg>
              <span className="[position:absolute] [right:-8px] [top:-8px] [width:22px] [height:22px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:11px] [font-weight:800] [display:flex] [align-items:center] [justify-content:center]">
                {"3"}
              </span>
            </span>
            <div className="[width:100%] [box-sizing:border-box] [padding:12px_10px] [border-radius:14px] [background:#f4f0fe] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_18%,_#ffffff)] [display:flex] [flex-direction:column] [gap:4px]">
              <b className="[font-size:14.5px] [font-weight:800] [color:#5b3fc4]">{t("Каталог sync")}</b>
              <span className="[font-size:12px] [color:#4a5272]">{t("Кэш fallback · гар ба ар тал")}</span>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[position:relative] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none] [outline:6px_solid_#ffffff]">
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
              </svg>
              <span className="[position:absolute] [right:-8px] [top:-8px] [width:22px] [height:22px] [border-radius:50%] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:11px] [font-weight:800] [display:flex] [align-items:center] [justify-content:center]">
                {"4"}
              </span>
            </span>
            <div className="[width:100%] [box-sizing:border-box] [padding:12px_10px] [border-radius:14px] [background:#fff4e0] [border:1px_solid_color-mix(in_srgb,_#9a5a00_18%,_#ffffff)] [display:flex] [flex-direction:column] [gap:4px]">
              <b className="[font-size:14.5px] [font-weight:800] [color:#9a5a00]">{t("Суулгалт")}</b>
              <span className="[font-size:12px] [color:#4a5272]">{t("Гурван түвшний аль нэгэнд")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
