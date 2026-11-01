"use client";

import { useT } from "../t";
// Part 4 of the Developers design artboard (landing/Developers.dc.html).
export default function Part4() {
  const t = useT();
  return (
    <section className="[padding:80px_20px_0]">
      <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
        <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_0.8fr)_minmax(0,_2fr)] [gap:28px] [align-items:center] [background:linear-gradient(160deg,_#ffffff_0%,_var(--site-tint)_100%)] [border:1px_solid_#dfe6f5] [border-radius:32px] [padding:32px]">
          <div className="[display:flex] [flex-direction:column] [gap:16px]">
            <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
              {t("КОДООС ТООЛСОН")}
            </span>
            <h2 className="lp-h2 [margin:0] [font-size:30px] [font-weight:800] [letter-spacing:-0.035em] [line-height:1.15]">
              <span className="[white-space:nowrap]">{t("Тоо нь амлалт биш —")}</span>
              <br />
              <span className="[color:var(--site-accent)]">{t("кодоос тоолсон")}</span>
            </h2>
            <span className="[font-size:14px] [color:#4a5272] [line-height:1.6]">
              {t("Бүгд git ls-files-ээр тоологдоно. Зам, schema-ийн тоог CI өөрөө golden файл ба тестээр шалгадаг.")}
            </span>
            <span className="[align-self:flex-start] [display:inline-flex] [align-items:center] [gap:8px] [padding:7px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#dfe6f5] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)]">
              <span className="[width:8px] [height:8px] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"main · 2026-10-24"}
            </span>
          </div>
          <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:12px]">
            <div className="lp-card [padding:18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
                <span className="[width:38px] [height:38px] [border-radius:12px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#5f6989]">{"Go"}</span>
              </div>
              <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:var(--site-accent)] [line-height:1]">
                {"74 266"}
              </b>
              <span className="[font-size:13px] [color:#4a5272] [line-height:1.45]">{t("Go эх кодын мөр")}</span>
            </div>
            <div className="lp-card [padding:18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
                <span className="[width:38px] [height:38px] [border-radius:12px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
                    <path d="M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
                  </svg>
                </span>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#5f6989]">
                  {t("Тест")}
                </span>
              </div>
              <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:#0b7a6b] [line-height:1]">{"74%"}</b>
              <span className="[height:6px] [border-radius:3px] [background:#eceff7] [overflow:hidden] [display:block]" aria-hidden="true">
                <span className="[display:block] [width:74%] [height:100%] [border-radius:3px] [background:linear-gradient(90deg,_#22c55e,_#0b7a6b)]" />
              </span>
              <span className="[font-size:13px] [color:#4a5272] [line-height:1.45]">
                {t("Тестийн мөр эх кодтой харьцуулахад · 361 файл")}
              </span>
            </div>
            <div className="lp-card [padding:18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
                <span className="[width:38px] [height:38px] [border-radius:12px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
                    <path d="M6 3v12a3 3 0 0 0 3 3h9M15 15l3 3-3 3M6 3a3 3 0 1 1 0 6" />
                  </svg>
                </span>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#5f6989]">{"HTTP"}</span>
              </div>
              <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:#5b3fc4] [line-height:1]">{"250"}</b>
              <span className="[font-size:13px] [color:#4a5272] [line-height:1.45]">{t("HTTP зам — golden файлд түгжигдсэн")}</span>
            </div>
            <div className="lp-card [padding:18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
                <span className="[width:38px] [height:38px] [border-radius:12px] [background:#fff4e0] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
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
                <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#5f6989]">{"SQL"}</span>
              </div>
              <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:#9a5a00] [line-height:1]">{"158"}</b>
              <span className="[font-size:13px] [color:#4a5272] [line-height:1.45]">{t("PostgreSQL миграц")}</span>
            </div>
            <div className="lp-card [padding:18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
                <span className="[width:38px] [height:38px] [border-radius:12px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#5f6989]">{"TS"}</span>
              </div>
              <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:var(--site-accent)] [line-height:1]">
                {"532"}
              </b>
              <span className="[font-size:13px] [color:#4a5272] [line-height:1.45]">{t("TypeScript файл — вэб бүрхүүл ба консол")}</span>
            </div>
            <div className="lp-card [padding:18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
                <span className="[width:38px] [height:38px] [border-radius:12px] [background:#fdf0ed] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center]">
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
                    <path d="M3 5h12M9 3v2M5 5c0 4 3 7 7 9M13 5c0 3-3 7-8 9M12 21l4-9 4 9M13.5 18h5" />
                  </svg>
                </span>
                <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#5f6989]">{"i18n"}</span>
              </div>
              <b className="[font-size:34px] [font-weight:800] [letter-spacing:-0.04em] [color:#b23a26] [line-height:1]">{"7"}</b>
              <span className="[font-size:13px] [color:#4a5272] [line-height:1.45]">{t("Хэл — монгол, англи + 5 overlay")}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
