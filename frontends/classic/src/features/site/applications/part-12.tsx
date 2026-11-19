"use client";

import { useT } from "../t";
// Part 12 of the Applications design artboard (landing/Apps.dc.html).
export default function Part12() {
  const t = useT();
  return (
    <div className="[margin-top:auto] [padding:16px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:12px]">
      <b className="[font-size:11.5px] [letter-spacing:0.1em] [color:#5f6989]">{t("НЭГ БҮТЭЦ")}</b>
      <div className="[display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:6px] [align-items:center]">
        <div className="[position:relative] [display:flex] [flex-direction:column] [align-items:center] [gap:6px]">
          <span className="[width:38px] [height:38px] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 4h18v12H3zM8 20h8M12 16v4" />
            </svg>
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#2b3664]">{"web shell"}</span>
          <span
            className="[position:absolute] [left:calc(50%_+_24px)] [right:calc(-50%_+_24px)] [top:19px] [border-top:2px_dashed_#cfe1fb]"
            aria-hidden="true"
          />
        </div>
        <div className="[position:relative] [display:flex] [flex-direction:column] [align-items:center] [gap:6px]">
          <span className="[width:38px] [height:38px] [border-radius:12px] [background:color-mix(in_srgb,_#5b3fc4_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_22%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 12h4l2-6 4 12 2-6h4" />
            </svg>
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#2b3664]">{"bridge"}</span>
          <span
            className="[position:absolute] [left:calc(50%_+_24px)] [right:calc(-50%_+_24px)] [top:19px] [border-top:2px_dashed_#cfe1fb]"
            aria-hidden="true"
          />
        </div>
        <div className="[position:relative] [display:flex] [flex-direction:column] [align-items:center] [gap:6px]">
          <span className="[width:38px] [height:38px] [border-radius:12px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 4h16v6H4zM4 14h16v6H4z" />
            </svg>
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#2b3664]">{"backend"}</span>
          <span
            className="[position:absolute] [left:calc(50%_+_24px)] [right:calc(-50%_+_24px)] [top:19px] [border-top:2px_dashed_#cfe1fb]"
            aria-hidden="true"
          />
        </div>
        <div className="[position:relative] [display:flex] [flex-direction:column] [align-items:center] [gap:6px]">
          <span className="[width:38px] [height:38px] [border-radius:12px] [background:color-mix(in_srgb,_#9a5a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#9a5a00_22%,_#ffffff)] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20" />
            </svg>
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#2b3664]">{"PWA"}</span>
        </div>
      </div>
      <span className="[display:flex] [align-items:center] [gap:8px] [font-size:13px] [color:#2b3664]">
        <span className="[color:var(--site-accent)] [display:flex]">
          <svg
            aria-hidden="true"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
          </svg>
        </span>
        {t("Нэг web shell, нэг backend. Linux дээр PWA.")}
      </span>
    </div>
  );
}
