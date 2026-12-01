"use client";

import { useT } from "../t";
// Part 8 of the Applications design artboard (landing/Apps.dc.html).
export default function Part8() {
  const t = useT();
  return (
    <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:28px] [padding:16px] [display:flex] [flex-direction:column] [gap:12px]">
      <div className="lp-cmp [flex:1] [display:grid] [grid-template-columns:minmax(0,_0.85fr)_minmax(0,_1fr)_minmax(0,_1fr)] [grid-template-rows:auto_repeat(4,_1fr)] [column-gap:10px]">
        <div className="[grid-column:1] [grid-row:1_/_span_5] [border-radius:22px] [background:linear-gradient(180deg,_#f6f2ff,_#faf8ff)] [border:1px_solid_#e4dbfb]" />
        <div className="[grid-column:1] [grid-row:1] [position:relative] [padding:16px] [display:flex] [flex-direction:column] [justify-content:flex-end] [gap:8px]">
          <span className="[width:40px] [height:40px] [border-radius:12px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M12 3v18" />
            </svg>
          </span>
          <span className="[font-size:12px] [font-weight:800] [letter-spacing:0.08em] [color:#5b3fc4]">{t("ХАРЬЦУУЛАЛТ")}</span>
        </div>
        <div className="[grid-column:2] [grid-row:1_/_span_5] [border-radius:22px] [background:linear-gradient(180deg,_var(--site-tint),_#f6f9ff)] [border:1.5px_solid_#cfe1fb] [box-shadow:0_18px_36px_-24px_rgba(24,105,235,0.6)]" />
        <div className="[grid-column:3] [grid-row:1_/_span_5] [border-radius:22px] [background:#f7f8fb] [border:1px_solid_#eceff7]" />
        <div className="[grid-column:2] [grid-row:1] [position:relative] [padding:16px] [display:flex] [flex-direction:column] [gap:8px]">
          <span className="[align-self:flex-start] [padding:2px_9px] [border-radius:9999px] [background:var(--site-accent)] [color:#ffffff] [font-size:11px] [font-weight:800]">
            {t("Анхдагч")}
          </span>
          <div className="[display:flex] [align-items:center] [gap:10px]">
            <span className="[width:40px] [height:40px] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
              {"e-ID"}
            </span>
            <div className="[display:flex] [flex-direction:column]">
              <b className="[font-size:16px] [font-weight:800]">{"e-ID Mongolia"}</b>
              <span className="[font-size:12.5px] [color:#4a5272] [font-weight:600]">{t("Тоон гарын үсэг")}</span>
            </div>
          </div>
        </div>
        <div className="[grid-column:3] [grid-row:1] [position:relative] [padding:16px] [display:flex] [flex-direction:column] [gap:8px]">
          <span className="[align-self:flex-start] [padding:2px_9px] [border-radius:9999px] [background:#e3e8f3] [color:#2b3664] [font-size:11px] [font-weight:800]">
            {t("Байгууллагын")}
          </span>
          <div className="[display:flex] [align-items:center] [gap:10px]">
            <span className="[width:40px] [height:40px] [border-radius:12px] [background:color-mix(in_srgb,_#475569_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#475569_22%,_#ffffff)] [color:#475569] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
                <path d="M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01" />
              </svg>
            </span>
            <div className="[display:flex] [flex-direction:column]">
              <b className="[font-size:16px] [font-weight:800]">{"Gerege eSign"}</b>
              <span className="[font-size:12.5px] [color:#4a5272] [font-weight:600]">{t("HSM тоног төхөөрөмж")}</span>
            </div>
          </div>
        </div>
        <div className="[grid-column:1] [grid-row:2] [position:relative] [margin:0_12px] [padding:12px_4px] [border-bottom:1px_solid_#e9e2fb] [display:flex] [align-items:center] [gap:10px] [font-size:13.5px] [font-weight:800] [color:#2b3664]">
          <span className="[width:36px] [height:36px] [flex:none] [border-radius:12px] [background:color-mix(in_srgb,_#d97706_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#d97706_22%,_#ffffff)] [color:#d97706] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10.8 12.2L20 3M16 7l3 3" />
            </svg>
          </span>
          {t("Хувийн түлхүүр")}
        </div>
        <div className="[grid-column:2] [grid-row:2] [position:relative] [margin:0_12px] [padding:12px_6px] [border-bottom:1px_solid_#d9e4fb] [display:flex] [align-items:center] [gap:10px] [font-size:14px] [font-weight:800] [color:#0f1a4a]">
          <span className="[width:24px] [height:24px] [flex:none] [border-radius:50%] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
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
          {t("Иргэний өөрийн төхөөрөмжид")}
        </div>
        <div className="[grid-column:3] [grid-row:2] [position:relative] [margin:0_12px] [padding:12px_6px] [border-bottom:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:10px] [font-size:14px] [font-weight:600] [color:#2b3664]">
          <span className="[width:24px] [height:24px] [flex:none] [border-radius:50%] [background:#e3e8f3] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14" />
            </svg>
          </span>
          {t("Сервер талын HSM-д")}
        </div>
        <div className="[grid-column:1] [grid-row:3] [position:relative] [margin:0_12px] [padding:12px_4px] [border-bottom:1px_solid_#e9e2fb] [display:flex] [align-items:center] [gap:10px] [font-size:13.5px] [font-weight:800] [color:#2b3664]">
          <span className="[width:36px] [height:36px] [flex:none] [border-radius:12px] [background:color-mix(in_srgb,_#2563eb_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#2563eb_22%,_#ffffff)] [color:#2563eb] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
            </svg>
          </span>
          {t("Иргэн юу хийх вэ")}
        </div>
        <div className="[grid-column:2] [grid-row:3] [position:relative] [margin:0_12px] [padding:12px_6px] [border-bottom:1px_solid_#d9e4fb] [display:flex] [align-items:center] [gap:10px] [font-size:14px] [font-weight:800] [color:#0f1a4a]">
          <span className="[width:24px] [height:24px] [flex:none] [border-radius:50%] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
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
          {t("PIN2-оор зөвшөөрнө")}
        </div>
        <div className="[grid-column:3] [grid-row:3] [position:relative] [margin:0_12px] [padding:12px_6px] [border-bottom:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:10px] [font-size:14px] [font-weight:600] [color:#2b3664]">
          <span className="[width:24px] [height:24px] [flex:none] [border-radius:50%] [background:#e3e8f3] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14" />
            </svg>
          </span>
          {t("Утас ба регистрээр нотолно")}
        </div>
        <div className="[grid-column:1] [grid-row:4] [position:relative] [margin:0_12px] [padding:12px_4px] [border-bottom:1px_solid_#e9e2fb] [display:flex] [align-items:center] [gap:10px] [font-size:13.5px] [font-weight:800] [color:#2b3664]">
          <span className="[width:36px] [height:36px] [flex:none] [border-radius:12px] [background:color-mix(in_srgb,_#7c3aed_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c3aed_22%,_#ffffff)] [color:#7c3aed] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M6 3v12a3 3 0 0 0 3 3h9M15 15l3 3-3 3M6 3a3 3 0 1 1 0 6" />
            </svg>
          </span>
          {t("Урсгал")}
        </div>
        <div className="[grid-column:2] [grid-row:4] [position:relative] [margin:0_12px] [padding:12px_6px] [border-bottom:1px_solid_#d9e4fb] [display:flex] [align-items:center] [gap:10px] [font-size:14px] [font-weight:800] [color:#0f1a4a]">
          <span className="[width:24px] [height:24px] [flex:none] [border-radius:50%] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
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
          {t("Асинхрон — код тулгана")}
        </div>
        <div className="[grid-column:3] [grid-row:4] [position:relative] [margin:0_12px] [padding:12px_6px] [border-bottom:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:10px] [font-size:14px] [font-weight:600] [color:#2b3664]">
          <span className="[width:24px] [height:24px] [flex:none] [border-radius:50%] [background:#e3e8f3] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14" />
            </svg>
          </span>
          {t("Синхрон")}
        </div>
        <div className="[grid-column:1] [grid-row:5] [position:relative] [margin:0_12px] [padding:12px_4px] [display:flex] [align-items:center] [gap:10px] [font-size:13.5px] [font-weight:800] [color:#2b3664]">
          <span className="[width:36px] [height:36px] [flex:none] [border-radius:12px] [background:color-mix(in_srgb,_#059669_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#059669_22%,_#ffffff)] [color:#059669] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" />
            </svg>
          </span>
          {t("Хуулийн хүч")}
        </div>
        <div className="[grid-column:2] [grid-row:5] [position:relative] [margin:0_12px] [padding:12px_6px] [display:flex] [align-items:center] [gap:10px] [font-size:14px] [font-weight:800] [color:#0f1a4a]">
          <span className="[width:24px] [height:24px] [flex:none] [border-radius:50%] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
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
          {t("Баталгаажсан (qualified)")}
        </div>
        <div className="[grid-column:3] [grid-row:5] [position:relative] [margin:0_12px] [padding:12px_6px] [display:flex] [align-items:center] [gap:10px] [font-size:14px] [font-weight:600] [color:#2b3664]">
          <span className="[width:24px] [height:24px] [flex:none] [border-radius:50%] [background:#e3e8f3] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14" />
            </svg>
          </span>
          {t("Энгийн")}
        </div>
      </div>
      <div className="[padding:14px_16px] [border-radius:18px] [background:#f6f2ff] [border:1px_solid_#e4dbfb] [display:grid] [grid-template-columns:minmax(0,_1fr)_auto] [gap:14px] [align-items:center]">
        <div className="[display:flex] [align-items:center] [gap:10px]">
          <span className="[width:34px] [height:34px] [flex:none] [border-radius:10px] [background:color-mix(in_srgb,_#e11d48_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e11d48_22%,_#ffffff)] [color:#e11d48] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </span>
          <span className="[font-size:13px] [color:#2b3664] [line-height:1.5]">
            {t("Байгууллага HSM-ийг бодлогоосоо бүрмөсөн унтрааж болно.")}
          </span>
        </div>
        <span
          className="[display:inline-flex] [align-items:center] [gap:8px] [font-size:12px] [font-weight:700] [color:#4a5272]"
          aria-hidden="true"
        >
          {"HSM"}
          <span className="[position:relative] [width:38px] [height:22px] [border-radius:11px] [background:#5b3fc4]">
            <span className="[position:absolute] [right:3px] [top:3px] [width:16px] [height:16px] [border-radius:50%] [background:#ffffff]" />
          </span>
        </span>
      </div>
    </div>
  );
}
