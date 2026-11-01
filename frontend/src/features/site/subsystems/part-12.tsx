"use client";

import { useT } from "../t";
// Part 12 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part12() {
  const t = useT();
  return (
    <>
      <div
        className="[position:absolute] [left:-60px] [bottom:-80px] [width:280px] [height:280px] [border-radius:50%] [border:1px_solid_rgba(24,105,235,0.10)] [box-shadow:0_0_0_36px_rgba(24,105,235,0.03),_0_0_0_72px_rgba(24,105,235,0.02)]"
        aria-hidden="true"
      />
      <div className="[position:relative] [display:flex] [flex-direction:column] [gap:16px]">
        <div className="[display:flex] [align-items:center] [gap:14px]">
          <span className="[width:64px] [height:64px] [border-radius:20px] [background:linear-gradient(160deg,_#4f7cf7,_var(--site-accent))] [display:flex] [align-items:center] [justify-content:center] [box-shadow:0_16px_30px_-14px_rgba(24,105,235,0.8)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- the 3D mark is a small static file */}
            <img src="/brand.webp" width={38} height={38} alt="" />
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:4px]">
            <b className="[font-size:28px] [font-weight:800] [letter-spacing:-0.03em]">{"Gerege Nexus"}</b>
            <a
              className="[align-self:flex-start] [display:inline-flex] [align-items:center] [gap:6px] [padding:3px_10px] [border-radius:8px] [background:#ffffff] [border:1px_solid_#dfe6f5] [font-family:var(--font-landing-mono)] [font-size:12.5px] [font-weight:600]"
              href="https://nexus.gerege.net/"
            >
              <span className="[width:7px] [height:7px] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"nexus.gerege.net"}
            </a>
          </div>
        </div>
        <span className="[font-size:16px] [color:#2b3664] [line-height:1.6]">
          {t("Платформ өөрөө — вэб бүрхүүл ба /api/v1. Next.js + Go.")}
        </span>
        <div className="[display:flex] [gap:8px] [flex-wrap:wrap]">
          <span className="[display:inline-flex] [align-items:center] [gap:8px] [padding:8px_12px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#dfe6f5]">
            <b className="[font-size:13px]">{"Next.js"}</b>
            <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">{t("вэб бүрхүүл")}</span>
          </span>
          <span className="[display:inline-flex] [align-items:center] [gap:8px] [padding:8px_12px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#dfe6f5]">
            <b className="[font-size:13px]">{"Go"}</b>
            <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">{"/api/v1"}</span>
          </span>
          <span className="[display:inline-flex] [align-items:center] [gap:8px] [padding:8px_12px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#dfe6f5]">
            <b className="[font-size:13px]">{"PostgreSQL"}</b>
            <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">{"RLS"}</span>
          </span>
        </div>
        <div className="[display:flex] [gap:10px] [align-items:flex-start] [padding:14px_16px] [border-radius:16px] [background:#fff4e0] [border:1px_solid_#fbe3b8]">
          <span className="[color:#9a5a00] [display:flex] [margin-top:1px]">
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
            </svg>
          </span>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.55]">
            {t("Хаягууд кодод биш, суулгацын тохиргоонд. Тохируулаагүй үйлчилгээ нүүрэнд харагдахгүй.")}
          </span>
        </div>
      </div>
    </>
  );
}
