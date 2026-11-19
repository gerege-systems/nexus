"use client";

import { useT } from "../t";
// Part 4 of the Home design artboard (landing/Home.dc.html).
export default function Part4() {
  const t = useT();
  return (
    <>
      <div className="lp-3 [position:relative] [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:14px]">
        <div
          className="[position:relative] [overflow:hidden] [background:linear-gradient(180deg,_var(--site-tint)_0%,_#ffffff_45%)] [border:1px_solid_#e6eaf5] [border-radius:20px] [padding:18px] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_10px_24px_-20px_rgba(15,26,74,0.4)]"
          style={{ borderTop: "3px solid var(--site-accent)" }}
        >
          <div className="[display:flex] [align-items:center] [gap:10px]">
            <span className="[width:44px] [height:44px] [flex:none] [border-radius:14px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
                <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4" />
              </svg>
            </span>
            <span className="[display:flex] [flex-direction:column] [gap:3px] [min-width:0]">
              <b className="[font-size:15.5px] [font-weight:800]">{t("Ажлын урсгал")}</b>
              <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)]">
                {"/api/v1/*"}
              </code>
            </span>
          </div>
          <span className="[font-size:13px] [color:#4a5272] [line-height:1.5]">
            {t("Байгууллага доторх хүн: гишүүнчлэл, эрх, апп, баримт, тайлан, SSO.")}
          </span>
          <div className="[margin-top:auto] [padding-top:10px] [border-top:1px_solid_#eceff7] [display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:3px_8px] [border-radius:7px] [background:#f5f7fc] [font-family:var(--font-landing-mono)] [font-size:11px] [color:#2b3664]">
              {"nexus.gerege.net"}
            </span>
            <span className="[display:inline-flex] [align-items:center] [gap:4px] [padding:3px_8px] [border-radius:7px] [background:var(--site-tint)] [font-family:var(--font-landing-mono)] [font-size:11px] [color:var(--site-accent)]">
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
                <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              {"session_token"}
            </span>
          </div>
        </div>
        <div
          className="[position:relative] [overflow:hidden] [background:linear-gradient(180deg,_#f4f0fe_0%,_#ffffff_45%)] [border:1px_solid_#e6eaf5] [border-radius:20px] [padding:18px] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_10px_24px_-20px_rgba(15,26,74,0.4)]"
          style={{ borderTop: "3px solid #5b3fc4" }}
        >
          <div className="[display:flex] [align-items:center] [gap:10px]">
            <span className="[width:44px] [height:44px] [flex:none] [border-radius:14px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
              </svg>
            </span>
            <span className="[display:flex] [flex-direction:column] [gap:3px] [min-width:0]">
              <b className="[font-size:15.5px] [font-weight:800]">{t("Хүний урсгал")}</b>
              <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4]">
                {"/api/v1/me/*"}
              </code>
            </span>
          </div>
          <span className="[font-size:13px] [color:#4a5272] [line-height:1.5]">
            {t("Хүн өөрөө, аль ч байгууллагаас гадуур: түүнд ирсэн зүйлс, хүсэлт, хувийн аппууд.")}
          </span>
          <div className="[margin-top:auto] [padding-top:10px] [border-top:1px_solid_#eceff7] [display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:3px_8px] [border-radius:7px] [background:#f5f7fc] [font-family:var(--font-landing-mono)] [font-size:11px] [color:#2b3664]">
              {"nexus.gerege.net"}
            </span>
            <span className="[display:inline-flex] [align-items:center] [gap:4px] [padding:3px_8px] [border-radius:7px] [background:#f4f0fe] [font-family:var(--font-landing-mono)] [font-size:11px] [color:#5b3fc4]">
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
                <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              {"session_token"}
            </span>
          </div>
        </div>
        <div
          className="[position:relative] [overflow:hidden] [background:linear-gradient(180deg,_#fff4e0_0%,_#ffffff_45%)] [border:1px_solid_#e6eaf5] [border-radius:20px] [padding:18px] [display:flex] [flex-direction:column] [gap:10px] [box-shadow:0_10px_24px_-20px_rgba(15,26,74,0.4)]"
          style={{ borderTop: "3px solid #9a5a00" }}
        >
          <div className="[display:flex] [align-items:center] [gap:10px]">
            <span className="[width:44px] [height:44px] [flex:none] [border-radius:14px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
              </svg>
            </span>
            <span className="[display:flex] [flex-direction:column] [gap:3px] [min-width:0]">
              <b className="[font-size:15.5px] [font-weight:800]">{t("Операторын урсгал")}</b>
              <code className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#9a5a00]">
                {"/api/platform/v1/*"}
              </code>
            </span>
          </div>
          <span className="[font-size:13px] [color:#4a5272] [line-height:1.5]">
            {t("Суулгацыг удирдагч: байгууллагын амьдралын мөчлөг, аудит, квот, тохиргоо.")}
          </span>
          <div className="[margin-top:auto] [padding-top:10px] [border-top:1px_solid_#eceff7] [display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:3px_8px] [border-radius:7px] [background:#f5f7fc] [font-family:var(--font-landing-mono)] [font-size:11px] [color:#2b3664]">
              {"admin.nexus.gerege.net"}
            </span>
            <span className="[display:inline-flex] [align-items:center] [gap:4px] [padding:3px_8px] [border-radius:7px] [background:#fff4e0] [font-family:var(--font-landing-mono)] [font-size:11px] [color:#9a5a00]">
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
                <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              {"cp_session"}
            </span>
          </div>
        </div>
      </div>
      <div className="[display:flex] [justify-content:center]">
        <span className="[display:inline-flex] [align-items:center] [gap:8px] [padding:6px_14px] [border-radius:9999px] [background:#fdf0ed] [border:1px_dashed_#f3a8a0] [font-size:12.5px] [font-weight:700] [color:#b23a26]">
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
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
          {t("Урсгалууд хоорондоо import хийдэггүй — тест батална")}
        </span>
      </div>
      <svg className="[display:block]" aria-hidden="true" width="100%" height="40" viewBox="0 0 600 40" preserveAspectRatio="none">
        <path
          d="M100 0 V10 Q100 20 110 20 H290 Q300 20 300 26 V40 M500 0 V10 Q500 20 490 20 H310 Q300 20 300 26 M300 0 V40"
          fill="none"
          stroke="#3cc4ad"
          strokeWidth="2"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="[display:flex] [align-items:center] [gap:8px] [font-size:11.5px] [font-weight:800] [letter-spacing:0.1em] [color:#5f6989]">
        <span className="[width:24px] [height:24px] [border-radius:8px] [background:color-mix(in_srgb,_#0f9e8a_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0f9e8a_22%,_#ffffff)] [color:#0f9e8a] [font-family:var(--font-landing-mono)] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]">
          {"3"}
        </span>
        <span className="[color:#0f9e8a]">{t("ЦӨМ БА ӨГӨГДӨЛ")}</span>
      </span>
    </>
  );
}
