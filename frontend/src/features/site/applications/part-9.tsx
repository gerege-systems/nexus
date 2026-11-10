"use client";

import { useT } from "../t";
// Part 9 of the Applications design artboard (landing/Apps.dc.html).
export default function Part9() {
  const t = useT();
  return (
    <div className="lp-2 [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:28px] [padding:24px] [display:grid] [grid-template-columns:210px_minmax(0,_1fr)] [gap:24px] [align-items:center]">
      <div className="[display:flex] [flex-direction:column] [gap:8px]">
        <span className="[align-self:flex-start] [width:44px] [height:44px] [border-radius:14px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
        <b className="[font-size:18px] [font-weight:800]">{t("e-ID урсгал:")}</b>
        <span className="[font-size:12.5px] [color:#4a5272]">{t("Асинхрон — код тулгана")}</span>
        <span className="[align-self:flex-start] [margin-top:4px] [padding:3px_9px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:11px] [font-weight:800]">
          {t("Баталгаажсан (qualified)")}
        </span>
      </div>
      <div className="[position:relative]">
        <span
          className="lp-7-line [position:absolute] [left:12%] [right:12%] [top:26px] [height:3px] [border-radius:2px] [background:linear-gradient(90deg,_#5a95f0,_#a78bfa,_#f5b544,_#3cc4ad)] [opacity:0.6]"
          aria-hidden="true"
        />
        <div className="lp-4 [position:relative] [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:10px]">
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[width:52px] [height:52px] [border-radius:16px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_#ffffff]">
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
                <path d="M5 3l14 9-14 9z" />
              </svg>
            </span>
            <div className="[width:100%] [box-sizing:border-box] [padding:10px] [border-radius:14px] [background:var(--site-tint)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_18%,_#ffffff)] [display:flex] [flex-direction:column] [gap:4px]">
              <b className="[font-size:13px] [font-weight:800] [color:var(--site-accent)]">{t("1 · Эхлүүлэх")}</b>
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#4a5272]">{"nexus.Signer"}</span>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[width:52px] [height:52px] [border-radius:16px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_#ffffff]">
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
            </span>
            <div className="[width:100%] [box-sizing:border-box] [padding:10px] [border-radius:14px] [background:#f4f0fe] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_18%,_#ffffff)] [display:flex] [flex-direction:column] [gap:4px]">
              <b className="[font-size:13px] [font-weight:800] [color:#7c5ce6]">{t("2 · Код харуулах")}</b>
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#4a5272]">{t("код тулгана")}</span>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[width:52px] [height:52px] [border-radius:16px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_#ffffff]">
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
                <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
            </span>
            <div className="[width:100%] [box-sizing:border-box] [padding:10px] [border-radius:14px] [background:#fff4e0] [border:1px_solid_color-mix(in_srgb,_#e58a00_18%,_#ffffff)] [display:flex] [flex-direction:column] [gap:4px]">
              <b className="[font-size:13px] [font-weight:800] [color:#e58a00]">{t("3 · PIN2 зөвшөөрөх")}</b>
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#4a5272]">{"e-ID Mongolia"}</span>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:10px] [text-align:center]">
            <span className="[width:52px] [height:52px] [border-radius:16px] [background:color-mix(in_srgb,_#0f9e8a_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0f9e8a_22%,_#ffffff)] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center] [outline:6px_solid_#ffffff]">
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
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M9 15l2 2 4-4" />
              </svg>
            </span>
            <div className="[width:100%] [box-sizing:border-box] [padding:10px] [border-radius:14px] [background:#eaf8f4] [border:1px_solid_color-mix(in_srgb,_#0f9e8a_18%,_#ffffff)] [display:flex] [flex-direction:column] [gap:4px]">
              <b className="[font-size:13px] [font-weight:800] [color:#0f9e8a]">{t("4 · Гарын үсэгтэй PDF")}</b>
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#4a5272]">{"PAdES"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
