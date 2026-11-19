"use client";

import { useT } from "../t";
// Part 17 of the Security design artboard (landing/Security.dc.html).
export default function Part17() {
  const t = useT();
  return (
    <div className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [display:flex] [flex-direction:column] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]">
      <div className="[position:relative] [padding:20px_20px_16px] [background:linear-gradient(135deg,_#fff4e0_0%,_#ffffff_85%)] [border-bottom:1px_solid_#eceff7] [display:flex] [gap:14px] [align-items:center]">
        <span
          className="[position:absolute] [right:14px] [top:6px] [font-size:56px] [font-weight:800] [letter-spacing:-0.05em] [color:#e58a000d] [line-height:1]"
          aria-hidden="true"
        >
          {"04"}
        </span>
        <span className="[width:48px] [height:48px] [flex:none] [border-radius:15px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 4h18v16H3zM3 9h18M7 6.5h.01M10 6.5h.01" />
          </svg>
        </span>
        <div className="[position:relative] [display:flex] [flex-direction:column] [gap:3px] [min-width:0]">
          <b className="[font-size:17px] [font-weight:800]">{t("Вэб хамгаалалт")}</b>
          <span className="[font-size:12.5px] [color:#e58a00] [font-weight:700]">{t("Хөтөч дээрх халдлагаас")}</span>
        </div>
      </div>
      <div className="[padding:14px_20px_18px] [display:flex] [flex-direction:column] [gap:2px] [flex:1]">
        <div className="[display:grid] [grid-template-columns:22px_minmax(0,_1fr)] [gap:10px] [align-items:start] [padding:8px_0] [border-bottom:1px_dashed_#eceff7]">
          <span className="[width:20px] [height:20px] [margin-top:1px] [border-radius:50%] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.5]">{t("CSP — хүсэлт бүрт шинэ nonce, strict-dynamic")}</span>
        </div>
        <div className="[display:grid] [grid-template-columns:22px_minmax(0,_1fr)] [gap:10px] [align-items:start] [padding:8px_0] [border-bottom:1px_dashed_#eceff7]">
          <span className="[width:20px] [height:20px] [margin-top:1px] [border-radius:50%] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.5]">{t("frame-ancestors none — clickjacking хаалттай")}</span>
        </div>
        <div className="[display:grid] [grid-template-columns:22px_minmax(0,_1fr)] [gap:10px] [align-items:start] [padding:8px_0] [border-bottom:1px_dashed_#eceff7]">
          <span className="[width:20px] [height:20px] [margin-top:1px] [border-radius:50%] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.5]">{t("CSRF хамгаалалт middleware гинжинд")}</span>
        </div>
        <div className="[display:grid] [grid-template-columns:22px_minmax(0,_1fr)] [gap:10px] [align-items:start] [padding:8px_0] [border-bottom:1px_dashed_#eceff7]">
          <span className="[width:20px] [height:20px] [margin-top:1px] [border-radius:50%] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.5]">{t("HSTS, X-Content-Type-Options production-д")}</span>
        </div>
        <div className="[display:grid] [grid-template-columns:22px_minmax(0,_1fr)] [gap:10px] [align-items:start] [padding:8px_0] [border-bottom:1px_dashed_#eceff7]">
          <span className="[width:20px] [height:20px] [margin-top:1px] [border-radius:50%] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.5]">{"Cookie: HttpOnly, SameSite, Secure"}</span>
        </div>
        <div className="[display:grid] [grid-template-columns:22px_minmax(0,_1fr)] [gap:10px] [align-items:start] [padding:8px_0]">
          <span className="[width:20px] [height:20px] [margin-top:1px] [border-radius:50%] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.5]">
            {t("Open redirect хориотой — зөвхөн HTTPS, credential-гүй")}
          </span>
        </div>
      </div>
      <div className="[padding:10px_20px] [background:#f9fafc] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center]">
        <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">{"04 / 06"}</span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:3px_10px] [border-radius:9999px] [background:#fff4e0] [color:#e58a00] [font-size:11.5px] [font-weight:800]">
          <span className="[width:6px] [height:6px] [border-radius:50%] [background:#e58a00]" />
          {t("6 хяналт")}
        </span>
      </div>
    </div>
  );
}
