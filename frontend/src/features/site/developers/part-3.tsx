"use client";

import { useT } from "../t";
// Part 3 of the Developers design artboard (landing/Developers.dc.html).
export default function Part3() {
  const t = useT();
  return (
    <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1.25fr)_minmax(0,_1fr)] [gap:16px] [align-items:stretch]">
      <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:28px] [padding:24px] [display:flex] [flex-direction:column] [gap:16px]">
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <b className="[display:flex] [align-items:center] [gap:10px] [font-size:18px] [font-weight:800]">
            <span className="[width:36px] [height:36px] [border-radius:11px] [background:var(--site-tint)] [border:1px_solid_#cfe1fb] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M21 16V8l-9-5-9 5v8l9 5 9-5z" />
              </svg>
            </span>
            {t("SDK-ээс:")}
          </b>
          <span className="[padding:3px_10px] [border-radius:9999px] [background:var(--site-tint)] [font-size:12px] [font-weight:700] [color:var(--site-accent)]">
            {t("цөмөөс шууд")}
          </span>
        </div>
        <div className="lp-sdk [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:10px]">
          <div className="[padding:12px] [border-radius:16px] [background:linear-gradient(135deg,_var(--site-tint)_0%,_#ffffff_80%)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_16%,_#ffffff)] [display:flex] [align-items:center] [gap:10px]">
            <span className="[width:34px] [height:34px] [flex:none] [border-radius:11px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_20%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
              </svg>
            </span>
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"RegisterReport"}
            </code>
          </div>
          <div className="[padding:12px] [border-radius:16px] [background:linear-gradient(135deg,_#f4f0fe_0%,_#ffffff_80%)] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_16%,_#ffffff)] [display:flex] [align-items:center] [gap:10px]">
            <span className="[width:34px] [height:34px] [flex:none] [border-radius:11px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_20%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
              </svg>
            </span>
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"AI tools"}
            </code>
          </div>
          <div className="[padding:12px] [border-radius:16px] [background:linear-gradient(135deg,_#fff4e0_0%,_#ffffff_80%)] [border:1px_solid_color-mix(in_srgb,_#9a5a00_16%,_#ffffff)] [display:flex] [align-items:center] [gap:10px]">
            <span className="[width:34px] [height:34px] [flex:none] [border-radius:11px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_#9a5a00_20%,_#ffffff)] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
              </svg>
            </span>
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#9a5a00] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"JobRunner"}
            </code>
          </div>
          <div className="[padding:12px] [border-radius:16px] [background:linear-gradient(135deg,_#f4f0fe_0%,_#ffffff_80%)] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_16%,_#ffffff)] [display:flex] [align-items:center] [gap:10px]">
            <span className="[width:34px] [height:34px] [flex:none] [border-radius:11px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_20%,_#ffffff)] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M9 15l2 2 4-4" />
              </svg>
            </span>
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"nexus.Signer"}
            </code>
          </div>
          <div className="[padding:12px] [border-radius:16px] [background:linear-gradient(135deg,_#eaf8f4_0%,_#ffffff_80%)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_16%,_#ffffff)] [display:flex] [align-items:center] [gap:10px]">
            <span className="[width:34px] [height:34px] [flex:none] [border-radius:11px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_20%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
              </svg>
            </span>
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"PublicRead"}
            </code>
          </div>
          <div className="[padding:12px] [border-radius:16px] [background:linear-gradient(135deg,_#fdf0ed_0%,_#ffffff_80%)] [border:1px_solid_color-mix(in_srgb,_#b23a26_16%,_#ffffff)] [display:flex] [align-items:center] [gap:10px]">
            <span className="[width:34px] [height:34px] [flex:none] [border-radius:11px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_#b23a26_20%,_#ffffff)] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
              </svg>
            </span>
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#b23a26] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"PersonApp"}
            </code>
          </div>
        </div>
        <div className="[margin-top:auto] [padding:14px_16px] [border-radius:16px] [background:#eaf8f4] [border:1px_solid_#cdede5] [display:flex] [align-items:center] [gap:12px]">
          <span className="[width:36px] [height:36px] [flex:none] [border-radius:11px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M9 3h6M10 3v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-10V3" />
            </svg>
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:2px]">
            <code className="[font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:600] [color:#0b7a6b]">
              {"pkg/nexustest"}
            </code>
            <span className="[font-size:12.5px] [color:#2b3664]">{t("Тестийн багц")}</span>
          </div>
        </div>
      </div>
      <div className="[display:flex] [flex-direction:column] [gap:12px]">
        <div
          className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [flex:1] [background:linear-gradient(135deg,_#eaf8f4_0%,_#ffffff_70%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:18px_20px] [display:flex] [align-items:center] [gap:16px]"
          style={{ borderLeft: "4px solid #0b7a6b" }}
        >
          <span className="[width:46px] [height:46px] [flex:none] [border-radius:15px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M4 6h16M4 12h16M4 18h10" />
            </svg>
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:4px]">
            <b className="[font-family:var(--font-landing-mono)] [font-size:20px] [font-weight:600] [color:#0b7a6b]">{t("3 мөр")}</b>
            <span className="[font-size:13px] [color:#4a5272]">{t("main.go-д хангалттай")}</span>
          </div>
        </div>
        <div
          className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [flex:1] [background:linear-gradient(135deg,_var(--site-tint)_0%,_#ffffff_70%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:18px_20px] [display:flex] [align-items:center] [gap:16px]"
          style={{ borderLeft: "4px solid var(--site-accent)" }}
        >
          <span className="[width:46px] [height:46px] [flex:none] [border-radius:15px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
          <div className="[display:flex] [flex-direction:column] [gap:4px]">
            <b className="[font-family:var(--font-landing-mono)] [font-size:20px] [font-weight:600] [color:var(--site-accent)]">
              {"api.txt"}
            </b>
            <span className="[font-size:13px] [color:#4a5272]">{t("SDK гадаргуу snapshot-оор түгжигдсэн")}</span>
          </div>
        </div>
        <div
          className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [flex:1] [background:linear-gradient(135deg,_#f4f0fe_0%,_#ffffff_70%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:18px_20px] [display:flex] [align-items:center] [gap:16px]"
          style={{ borderLeft: "4px solid #5b3fc4" }}
        >
          <span className="[width:46px] [height:46px] [flex:none] [border-radius:15px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
            </svg>
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:4px]">
            <b className="[font-family:var(--font-landing-mono)] [font-size:20px] [font-weight:600] [color:#5b3fc4]">{"dbguard"}</b>
            <span className="[font-size:13px] [color:#4a5272]">{t("nexustest — production-той ижил")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
