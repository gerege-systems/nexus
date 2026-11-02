"use client";

import { useT } from "../t";
// Part 3 of the Applications design artboard (landing/Apps.dc.html).
export default function Part3() {
  const t = useT();
  return (
    <div className="[background:#ffffff] [border:1px_solid_#e3e9f6] [border-radius:28px] [overflow:hidden] [box-shadow:0_34px_70px_-34px_rgba(15,26,74,0.45)]">
      <div className="[padding:12px_16px] [background:#f6f8fc] [border-bottom:1px_solid_#eceff7] [display:flex] [align-items:center] [gap:10px]">
        <span className="[display:flex] [gap:5px]">
          <span className="[width:10px] [height:10px] [border-radius:50%] [background:#ef4444]" />
          <span className="[width:10px] [height:10px] [border-radius:50%] [background:#f59e0b]" />
          <span className="[width:10px] [height:10px] [border-radius:50%] [background:#22c55e]" />
        </span>
        <b className="[font-size:14px]">{"App Store"}</b>
        <span className="[margin-left:auto] [display:inline-flex] [align-items:center] [gap:6px] [padding:4px_10px] [border-radius:8px] [background:#eaf8f4] [color:#0b7a6b] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:700]">
          <svg
            aria-hidden="true"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
          </svg>
          {"Ed25519"}
        </span>
      </div>
      <div className="lp-mock [display:grid] [grid-template-columns:150px_minmax(0,_1fr)]">
        <div className="[padding:14px_10px] [background:#fafbfe] [border-right:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:4px]">
          <b className="[padding:0_8px_6px] [font-size:10.5px] [letter-spacing:0.1em] [color:#5f6989]">{t("ТҮВШИН")}</b>
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_8px] [border-radius:10px] [background:transparent] [color:#2b3664] [font-size:11px] [font-weight:800]">
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 4h18v12H3zM8 20h8M12 16v4" />
            </svg>
            {t("01 · КОНСОЛ")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_8px] [border-radius:10px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:11px] [font-weight:800]">
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20" />
            </svg>
            {t("02 · БАЙГУУЛЛАГА")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:8px] [padding:9px_8px] [border-radius:10px] [background:transparent] [color:#2b3664] [font-size:11px] [font-weight:800]">
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
            </svg>
            {t("03 · ХУВЬ ХҮН")}
          </span>
          <div className="[margin-top:auto] [padding:10px_8px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:4px]">
            <span className="[display:flex] [align-items:center] [gap:6px] [font-size:11px] [font-weight:700] [color:#0b7a6b]">
              <span className="nx-led [width:7px] [height:7px] [border-radius:50%] [background:#22c55e]" />
              {t("Каталог sync")}
            </span>
            <span className="[font-size:10.5px] [color:#5f6989]">{t("Кэш fallback")}</span>
          </div>
        </div>
        <div className="[padding:16px] [display:flex] [flex-direction:column] [gap:14px]">
          <div className="[display:flex] [align-items:center] [gap:8px] [padding:10px_12px] [border-radius:12px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:12.5px] [color:#4a5272]">
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 21l-4.3-4.3M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16z" />
            </svg>
            {"catalog/apps.json"}
            <span className="[margin-left:auto] [font-size:11px] [color:#5f6989]">{t("6 апп")}</span>
          </div>
          <div className="[display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:10px]">
            <div className="[position:relative] [padding:14px_10px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:44px] [height:44px] [border-radius:14px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M3 9l9-6 9 6v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-6h6v6" />
                </svg>
              </span>
              <b className="[font-size:12.5px] [font-weight:800] [color:#0f1a4a]">{t("Агуулах")}</b>
              <span className="[padding:2px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:700]">
                {t("✓ суулгасан")}
              </span>
            </div>
            <div className="[position:relative] [padding:14px_10px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:44px] [height:44px] [border-radius:14px] [background:color-mix(in_srgb,_#5b3fc4_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_22%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M9 13h6M9 17h4" />
                </svg>
              </span>
              <b className="[font-size:12.5px] [font-weight:800] [color:#0f1a4a]">{t("Нэхэмжлэл")}</b>
              <span className="[padding:2px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:700]">
                {t("✓ суулгасан")}
              </span>
            </div>
            <div className="[position:relative] [padding:14px_10px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:44px] [height:44px] [border-radius:14px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
                </svg>
              </span>
              <b className="[font-size:12.5px] [font-weight:800] [color:#0f1a4a]">{t("Тайлан")}</b>
              <span className="[padding:2px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:700]">
                {t("✓ суулгасан")}
              </span>
            </div>
            <div className="[position:relative] [padding:14px_10px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:44px] [height:44px] [border-radius:14px] [background:color-mix(in_srgb,_#9a5a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#9a5a00_22%,_#ffffff)] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
                </svg>
              </span>
              <b className="[font-size:12.5px] [font-weight:800] [color:#0f1a4a]">{t("AI туслах")}</b>
              <span className="[padding:2px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:700]">
                {t("✓ суулгасан")}
              </span>
            </div>
            <div className="[position:relative] [padding:14px_10px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:44px] [height:44px] [border-radius:14px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM9 15l2 2 4-4" />
                </svg>
              </span>
              <b className="[font-size:12.5px] [font-weight:800] [color:#0f1a4a]">{t("Гарын үсэг")}</b>
              <span className="[padding:2px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:700]">
                {t("✓ суулгасан")}
              </span>
            </div>
            <div className="[position:relative] [padding:14px_10px] [border-radius:18px] [background:#f7f8fb] [border:1px_dashed_#d3dae8] [display:flex] [flex-direction:column] [align-items:center] [gap:8px] [text-align:center]">
              <span className="[width:44px] [height:44px] [border-radius:14px] [background:#eceff7] [color:#9aa6cf] [display:flex] [align-items:center] [justify-content:center]">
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
              <b className="[font-size:12.5px] [font-weight:800] [color:#5f6989]">{t("Суулгаагүй")}</b>
              <span className="[padding:2px_8px] [border-radius:9999px] [background:#fdf0ed] [color:#b23a26] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:700]">
                {"403"}
              </span>
            </div>
          </div>
          <div className="[display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:8px]">
            <span className="[padding:7px_8px] [border-radius:9px] [background:#fff4e0] [color:#9a5a00] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600] [text-align:center] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"console_apps"}
            </span>
            <span className="[padding:7px_8px] [border-radius:9px] [background:var(--site-tint)] [color:var(--site-accent)] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600] [text-align:center] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"app_installations"}
            </span>
            <span className="[padding:7px_8px] [border-radius:9px] [background:#f4f0fe] [color:#5b3fc4] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600] [text-align:center] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"person_app_installations"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
