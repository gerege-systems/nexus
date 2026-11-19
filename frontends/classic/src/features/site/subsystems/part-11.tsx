"use client";

import { useT } from "../t";
// Part 11 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part11() {
  const t = useT();
  return (
    <div className="lp-6 [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:14px_18px] [display:grid] [grid-template-columns:repeat(7,_minmax(0,_1fr))] [gap:10px]">
      <div className="[display:flex] [align-items:center] [gap:10px] [min-width:0]">
        <span className="[width:40px] [height:40px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [min-width:0]">
          <b className="[font-size:14px] [font-weight:800] [white-space:nowrap]">{"e-ID Mongolia"}</b>
          <span className="[font-size:12px] [color:#4a5272] [white-space:nowrap]">{"QR · App2App"}</span>
        </span>
        <span className="lp-sep [flex:1] [min-width:8px] [border-top:1px_solid_#e6eaf5]" aria-hidden="true" />
      </div>
      <div className="[display:flex] [align-items:center] [gap:10px] [min-width:0]">
        <span className="[width:40px] [height:40px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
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
        <span className="[display:flex] [flex-direction:column] [min-width:0]">
          <b className="[font-size:14px] [font-weight:800] [white-space:nowrap]">{t("Консол")}</b>
          <span className="[font-size:12px] [color:#4a5272] [white-space:nowrap]">{t("TOTP · 4 үүрэг")}</span>
        </span>
        <span className="lp-sep [flex:1] [min-width:8px] [border-top:1px_solid_#e6eaf5]" aria-hidden="true" />
      </div>
      <div className="[display:flex] [align-items:center] [gap:10px] [min-width:0]">
        <span className="[width:40px] [height:40px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [min-width:0]">
          <b className="[font-size:14px] [font-weight:800] [white-space:nowrap]">{t("Дата агуулах")}</b>
          <span className="[font-size:12px] [color:#4a5272] [white-space:nowrap]">{t("Цаг тутам · BI")}</span>
        </span>
        <span className="lp-sep [flex:1] [min-width:8px] [border-top:1px_solid_#e6eaf5]" aria-hidden="true" />
      </div>
      <div className="[display:flex] [align-items:center] [gap:10px] [min-width:0]">
        <span className="[width:40px] [height:40px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [min-width:0]">
          <b className="[font-size:14px] [font-weight:800] [white-space:nowrap]">{t("Нөөцлөлт")}</b>
          <span className="[font-size:12px] [color:#4a5272] [white-space:nowrap]">{"restic · S3"}</span>
        </span>
        <span className="lp-sep [flex:1] [min-width:8px] [border-top:1px_solid_#e6eaf5]" aria-hidden="true" />
      </div>
      <div className="[display:flex] [align-items:center] [gap:10px] [min-width:0]">
        <span className="[width:40px] [height:40px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [min-width:0]">
          <b className="[font-size:14px] [font-weight:800] [white-space:nowrap]">{t("Хяналт")}</b>
          <span className="[font-size:12px] [color:#4a5272] [white-space:nowrap]">{"Prometheus"}</span>
        </span>
        <span className="lp-sep [flex:1] [min-width:8px] [border-top:1px_solid_#e6eaf5]" aria-hidden="true" />
      </div>
      <div className="[display:flex] [align-items:center] [gap:10px] [min-width:0]">
        <span className="[width:40px] [height:40px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [min-width:0]">
          <b className="[font-size:14px] [font-weight:800] [white-space:nowrap]">{t("Баримт бичиг")}</b>
          <span className="[font-size:12px] [color:#4a5272] [white-space:nowrap]">{t("MkDocs · 2 хэл")}</span>
        </span>
        <span className="lp-sep [flex:1] [min-width:8px] [border-top:1px_solid_#e6eaf5]" aria-hidden="true" />
      </div>
      <div className="[display:flex] [align-items:center] [gap:10px] [min-width:0]">
        <span className="[width:40px] [height:40px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [min-width:0]">
          <b className="[font-size:14px] [font-weight:800] [white-space:nowrap]">{t("Developer портал")}</b>
          <span className="[font-size:12px] [color:#4a5272] [white-space:nowrap]">{"developer.nexus"}</span>
        </span>
      </div>
    </div>
  );
}
