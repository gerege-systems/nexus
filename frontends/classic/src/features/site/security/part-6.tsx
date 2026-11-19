"use client";

import { useT } from "../t";
// Part 6 of the Security design artboard (landing/Security.dc.html).
export default function Part6() {
  const t = useT();
  return (
    <>
      <div className="lp-card [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_color-mix(in_srgb,_#ec7a68_9%,_#ffffff)_0%,_#ffffff_55%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:18px] [display:flex] [flex-direction:column] [gap:12px] [box-shadow:0_8px_20px_-18px_rgba(15,26,74,0.3)]">
        <span
          className="[position:absolute] [left:0] [right:0] [top:0] [height:3px] [background:#ec7a68] [opacity:0.6]"
          aria-hidden="true"
        />
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <span className="[width:44px] [height:44px] [border-radius:14px] [background:#fff1f3] [border:1px_solid_#d4442f22] [color:#d4442f] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </span>
          <span className="[padding:3px_9px] [border-radius:9999px] [background:#fff1f3] [font-size:11px] [font-weight:800] [color:#d4442f]">
            {t("Вэб давхарга")}
          </span>
        </div>
        <b className="[font-size:15.5px] [font-weight:800]">{"OWASP Top 10"}</b>
        <div className="[display:flex] [flex-direction:column] [gap:2px]">
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#fff1f3] [color:#d4442f] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {"CSP nonce · strict-dynamic"}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#fff1f3] [color:#d4442f] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {"CSRF middleware"}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#fff1f3] [color:#d4442f] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {"frame-ancestors none"}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#fff1f3] [color:#d4442f] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {t("Open redirect хориотой")}
          </span>
        </div>
        <div className="[margin-top:auto] [padding-top:10px] [display:flex] [align-items:center] [gap:10px]">
          <span className="[flex:1] [height:6px] [border-radius:3px] [background:#fff1f3] [overflow:hidden]" aria-hidden="true">
            <span className="[display:block] [width:100%] [height:100%] [border-radius:3px] [background:#d4442f] [opacity:0.55]" />
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#d4442f]">
            {t("4 / 4 кодод")}
          </span>
        </div>
      </div>
      <div className="lp-card [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_color-mix(in_srgb,_#5a95f0_9%,_#ffffff)_0%,_#ffffff_55%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:18px] [display:flex] [flex-direction:column] [gap:12px] [box-shadow:0_8px_20px_-18px_rgba(15,26,74,0.3)]">
        <span
          className="[position:absolute] [left:0] [right:0] [top:0] [height:3px] [background:#5a95f0] [opacity:0.6]"
          aria-hidden="true"
        />
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <span className="[width:44px] [height:44px] [border-radius:14px] [background:#eef4ff] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_13%,_transparent)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10.8 12.2L20 3M16 7l3 3" />
            </svg>
          </span>
          <span className="[padding:3px_9px] [border-radius:9999px] [background:#eef4ff] [font-size:11px] [font-weight:800] [color:var(--site-accent)]">
            {t("Танилт")}
          </span>
        </div>
        <b className="[font-size:15.5px] [font-weight:800]">{"OAuth 2.0 Security BCP"}</b>
        <div className="[display:flex] [flex-direction:column] [gap:2px]">
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#eef4ff] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {t("PKCE заавал")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#eef4ff] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {t("Refresh token эргэлт")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#eef4ff] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {t("constant-time харьцуулалт")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#eef4ff] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {t("Бүртгэлтэй redirect URI")}
          </span>
        </div>
        <div className="[margin-top:auto] [padding-top:10px] [display:flex] [align-items:center] [gap:10px]">
          <span className="[flex:1] [height:6px] [border-radius:3px] [background:#eef4ff] [overflow:hidden]" aria-hidden="true">
            <span className="[display:block] [width:100%] [height:100%] [border-radius:3px] [background:var(--site-accent)] [opacity:0.55]" />
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:var(--site-accent)]">
            {t("4 / 4 кодод")}
          </span>
        </div>
      </div>
    </>
  );
}
