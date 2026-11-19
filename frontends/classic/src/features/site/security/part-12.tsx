"use client";

import { useT } from "../t";
// Part 12 of the Security design artboard (landing/Security.dc.html).
export default function Part12() {
  const t = useT();
  return (
    <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:14px]">
      <div
        className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#eaf8f4_0%,_#ffffff_70%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:12px]"
        style={{ borderTop: "3px solid #0b7a6b" }}
      >
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <span className="[width:42px] [height:42px] [border-radius:13px] [background:#eaf8f4] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_20%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
            </svg>
          </span>
          <code className="[padding:3px_9px] [border-radius:8px] [background:#eaf8f4] [color:#0b7a6b] [font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600]">
            {"schema · test"}
          </code>
        </div>
        <b className="[font-size:16px] [font-weight:800] [color:#0b7a6b]">{t("Гурван schema")}</b>
        <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.55]">
          {t("workspace · registry · operator — хүснэгтийн тоог тест тоолж, хил давахыг барина")}
        </span>
        <span className="[margin-top:auto] [display:flex] [align-items:center] [gap:6px] [padding-top:10px] [border-top:1px_dashed_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [font-size:12px] [font-weight:700] [color:#0b7a6b]">
          <span className="[width:7px] [height:7px] [border-radius:50%] [background:#0b7a6b]" />
          {t("CI-д тест барина")}
        </span>
      </div>
      <div
        className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#f4f0fe_0%,_#ffffff_70%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:12px]"
        style={{ borderTop: "3px solid #5b3fc4" }}
      >
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <span className="[width:42px] [height:42px] [border-radius:13px] [background:#f4f0fe] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_20%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="19"
              height="19"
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
          <code className="[padding:3px_9px] [border-radius:8px] [background:#f4f0fe] [color:#5b3fc4] [font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600]">
            {"compile graph"}
          </code>
        </div>
        <b className="[font-size:16px] [font-weight:800] [color:#5b3fc4]">{t("Урсгалын хил")}</b>
        <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.55]">
          {t("Ажлын, хүний, операторын урсгал хоорондоо import хийхгүйг компиляцын граф шалгана")}
        </span>
        <span className="[margin-top:auto] [display:flex] [align-items:center] [gap:6px] [padding-top:10px] [border-top:1px_dashed_color-mix(in_srgb,_#5b3fc4_22%,_#ffffff)] [font-size:12px] [font-weight:700] [color:#5b3fc4]">
          <span className="[width:7px] [height:7px] [border-radius:50%] [background:#5b3fc4]" />
          {t("CI-д тест барина")}
        </span>
      </div>
      <div
        className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#fff4e0_0%,_#ffffff_70%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:12px]"
        style={{ borderTop: "3px solid #9a5a00" }}
      >
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <span className="[width:42px] [height:42px] [border-radius:13px] [background:#fff4e0] [border:1px_solid_color-mix(in_srgb,_#9a5a00_20%,_#ffffff)] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="19"
              height="19"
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
          <code className="[padding:3px_9px] [border-radius:8px] [background:#fff4e0] [color:#9a5a00] [font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600]">
            {t("250 зам")}
          </code>
        </div>
        <b className="[font-size:16px] [font-weight:800] [color:#9a5a00]">{t("Замын golden файл")}</b>
        <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.55]">
          {t("Шинэ HTTP зам бүр файлд бичигдэнэ — санамсаргүй нэмэгдэж чадахгүй")}
        </span>
        <span className="[margin-top:auto] [display:flex] [align-items:center] [gap:6px] [padding-top:10px] [border-top:1px_dashed_color-mix(in_srgb,_#9a5a00_22%,_#ffffff)] [font-size:12px] [font-weight:700] [color:#9a5a00]">
          <span className="[width:7px] [height:7px] [border-radius:50%] [background:#9a5a00]" />
          {t("CI-д тест барина")}
        </span>
      </div>
    </div>
  );
}
