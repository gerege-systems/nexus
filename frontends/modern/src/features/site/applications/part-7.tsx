"use client";

import { useT } from "../t";
// Part 7 of the Applications design artboard (landing/Apps.dc.html).
export default function Part7() {
  const t = useT();
  return (
    <div
      className="[background:linear-gradient(160deg,_#ffffff_0%,_#f4f0fe_100%)] [border:1px_solid_#e4dbfb] [border-radius:28px] [padding:22px] [display:flex] [flex-direction:column] [gap:10px] [align-items:stretch]"
      aria-hidden="true"
    >
      <div className="[align-self:center] [display:flex] [align-items:center] [gap:8px] [padding:10px_14px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#e6eaf5]">
        <span className="[width:30px] [height:30px] [border-radius:9px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
            <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
          </svg>
        </span>
        <b className="[font-size:13px]">{"App"}</b>
      </div>
      <span className="[align-self:center] [height:16px] [border-left:2px_dashed_#b9a5f2]" />
      <div className="[align-self:center] [padding:10px_16px] [border-radius:14px] [background:#5b3fc4] [color:#ffffff] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:600] [box-shadow:0_12px_24px_-12px_rgba(91,63,196,0.8)]">
        {"nexus.Signer"}
      </div>
      <svg width="100%" height="30" viewBox="0 0 200 30" preserveAspectRatio="none">
        <path
          d="M100 0 C100 18 50 12 50 30 M100 0 C100 18 150 12 150 30"
          fill="none"
          stroke="#b9a5f2"
          strokeWidth="1.6"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="[display:grid] [grid-template-columns:1fr_1fr] [gap:8px]">
        <div className="[padding:10px] [border-radius:14px] [background:var(--site-tint)] [border:1px_solid_#cfe1fb] [display:flex] [flex-direction:column] [gap:2px]">
          <b className="[font-size:12px] [color:var(--site-accent)]">{t("Тоон гарын үсэг · e-ID")}</b>
          <span className="[font-size:11px] [color:#2b3664]">{t("Иргэн · PIN2 · баталгаажсан")}</span>
        </div>
        <div className="[padding:10px] [border-radius:14px] [background:#eceff7] [border:1px_solid_#d5dcea] [display:flex] [flex-direction:column] [gap:2px]">
          <b className="[font-size:12px] [color:#2b3664]">{t("Байгууллагын тамга · HSM")}</b>
          <span className="[font-size:11px] [color:#4a5272]">{t("Сервер тал · энгийн")}</span>
        </div>
      </div>
      <svg width="100%" height="30" viewBox="0 0 200 30" preserveAspectRatio="none">
        <path
          d="M50 0 C50 18 100 12 100 30 M150 0 C150 18 100 12 100 30"
          fill="none"
          stroke="#b9a5f2"
          strokeWidth="1.6"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="[position:relative] [align-self:center] [width:78%] [background:#ffffff] [border:1px_solid_#e4dbfb] [border-radius:16px] [padding:14px] [display:flex] [flex-direction:column] [gap:7px] [box-shadow:0_18px_34px_-20px_rgba(91,63,196,0.55)]">
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <b className="[font-size:14px]">{t("Гэрээ.pdf")}</b>
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
            {"PAdES"}
          </code>
        </div>
        <span className="[height:5px] [border-radius:3px] [background:#eceff7]" />
        <span className="[height:5px] [width:80%] [border-radius:3px] [background:#eceff7]" />
        <span className="[height:5px] [width:60%] [border-radius:3px] [background:#eceff7]" />
        <span className="[position:absolute] [right:-10px] [bottom:-10px] [width:40px] [height:40px] [border-radius:50%] [background:color-mix(in_srgb,_#22c55e_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#22c55e_22%,_#ffffff)] [color:#22c55e] [display:flex] [align-items:center] [justify-content:center] [border:3px_solid_#ffffff]">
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
            <path d="M5 12l5 5L20 7" />
          </svg>
        </span>
      </div>
    </div>
  );
}
