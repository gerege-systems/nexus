"use client";

import { useT } from "../t";
// Part 7 of the Security design artboard (landing/Security.dc.html).
export default function Part7() {
  const t = useT();
  return (
    <>
      <div className="lp-card [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_color-mix(in_srgb,_#a78bfa_9%,_#ffffff)_0%,_#ffffff_55%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:18px] [display:flex] [flex-direction:column] [gap:12px] [box-shadow:0_8px_20px_-18px_rgba(15,26,74,0.3)]">
        <span
          className="[position:absolute] [left:0] [right:0] [top:0] [height:3px] [background:#a78bfa] [opacity:0.6]"
          aria-hidden="true"
        />
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <span className="[width:44px] [height:44px] [border-radius:14px] [background:#f5f1ff] [border:1px_solid_#7c5ce622] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M8 8l-5 4 5 4M16 8l5 4-5 4" />
            </svg>
          </span>
          <span className="[padding:3px_9px] [border-radius:9999px] [background:#f5f1ff] [font-size:11px] [font-weight:800] [color:#7c5ce6]">
            {"IdP"}
          </span>
        </div>
        <b className="[font-size:15.5px] [font-weight:800]">{"OpenID Connect"}</b>
        <div className="[display:flex] [flex-direction:column] [gap:2px]">
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#f5f1ff] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center]">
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
            {"RS256 id_token"}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#f5f1ff] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center]">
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
            {"/.well-known/jwks.json"}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#f5f1ff] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center]">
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
            {t("Access 1 цаг · opaque")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#f5f1ff] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center]">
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
            {"introspect"}
          </span>
        </div>
        <div className="[margin-top:auto] [padding-top:10px] [display:flex] [align-items:center] [gap:10px]">
          <span className="[flex:1] [height:6px] [border-radius:3px] [background:#f5f1ff] [overflow:hidden]" aria-hidden="true">
            <span className="[display:block] [width:100%] [height:100%] [border-radius:3px] [background:#7c5ce6] [opacity:0.55]" />
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#7c5ce6]">
            {t("4 / 4 кодод")}
          </span>
        </div>
      </div>
      <div className="lp-card [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_color-mix(in_srgb,_#3cc4ad_9%,_#ffffff)_0%,_#ffffff_55%)] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:18px] [display:flex] [flex-direction:column] [gap:12px] [box-shadow:0_8px_20px_-18px_rgba(15,26,74,0.3)]">
        <span
          className="[position:absolute] [left:0] [right:0] [top:0] [height:3px] [background:#3cc4ad] [opacity:0.6]"
          aria-hidden="true"
        />
        <div className="[display:flex] [justify-content:space-between] [align-items:center]">
          <span className="[width:44px] [height:44px] [border-radius:14px] [background:#ecfbf4] [border:1px_solid_#0f9e8a22] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5" />
            </svg>
          </span>
          <span className="[padding:3px_9px] [border-radius:9999px] [background:#ecfbf4] [font-size:11px] [font-weight:800] [color:#0f9e8a]">
            {t("Өгөгдөл")}
          </span>
        </div>
        <b className="[font-size:15.5px] [font-weight:800]">{"Defense in depth"}</b>
        <div className="[display:flex] [flex-direction:column] [gap:2px]">
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#ecfbf4] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center]">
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
            {t("tenant_id шүүлт")}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#ecfbf4] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center]">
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
            {"PostgreSQL RLS · dbguard"}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [border-bottom:1px_dashed_#eceff7] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#ecfbf4] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center]">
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
            {"SecretSealer"}
          </span>
          <span className="[display:flex] [align-items:center] [gap:10px] [padding:7px_0] [font-size:13px] [font-weight:600] [color:#1f2a55]">
            <span className="[width:20px] [height:20px] [flex:none] [border-radius:6px] [background:#ecfbf4] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center]">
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
            {"age · fail-closed"}
          </span>
        </div>
        <div className="[margin-top:auto] [padding-top:10px] [display:flex] [align-items:center] [gap:10px]">
          <span className="[flex:1] [height:6px] [border-radius:3px] [background:#ecfbf4] [overflow:hidden]" aria-hidden="true">
            <span className="[display:block] [width:100%] [height:100%] [border-radius:3px] [background:#0f9e8a] [opacity:0.55]" />
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#0f9e8a]">
            {t("4 / 4 кодод")}
          </span>
        </div>
      </div>
    </>
  );
}
