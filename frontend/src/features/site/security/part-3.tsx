"use client";

import { useT } from "../t";
// Part 3 of the Security design artboard (landing/Security.dc.html).
export default function Part3() {
  const t = useT();
  return (
    <div className="lp-layers [position:relative] [display:grid] [grid-template-columns:150px_minmax(0,_1fr)] [gap:14px] [align-items:center]">
      <div className="[display:flex] [flex-direction:column] [gap:10px]">
        <div className="[position:relative] [padding:10px_12px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#f3c2bc] [display:flex] [flex-direction:column] [gap:2px] [box-shadow:0_10px_20px_-16px_rgba(180,35,24,0.6)]">
          <span className="[display:flex] [align-items:center] [gap:6px] [font-size:12.5px] [font-weight:800] [color:#b23a26]">
            <span className="[width:18px] [height:18px] [border-radius:50%] [background:#fdf0ed] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </span>
            {"clickjacking"}
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#5f6989]">{"frame-ancestors none"}</span>
          <span className="[position:absolute] [right:-14px] [top:50%] [width:14px] [border-top:2px_dashed_#f3a8a0]" aria-hidden="true" />
        </div>
        <div className="[position:relative] [padding:10px_12px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#f3c2bc] [display:flex] [flex-direction:column] [gap:2px] [box-shadow:0_10px_20px_-16px_rgba(180,35,24,0.6)]">
          <span className="[display:flex] [align-items:center] [gap:6px] [font-size:12.5px] [font-weight:800] [color:#b23a26]">
            <span className="[width:18px] [height:18px] [border-radius:50%] [background:#fdf0ed] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </span>
            {"CSRF"}
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#5f6989]">{t("middleware гинжинд")}</span>
          <span className="[position:absolute] [right:-14px] [top:50%] [width:14px] [border-top:2px_dashed_#f3a8a0]" aria-hidden="true" />
        </div>
        <div className="[position:relative] [padding:10px_12px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#f3c2bc] [display:flex] [flex-direction:column] [gap:2px] [box-shadow:0_10px_20px_-16px_rgba(180,35,24,0.6)]">
          <span className="[display:flex] [align-items:center] [gap:6px] [font-size:12.5px] [font-weight:800] [color:#b23a26]">
            <span className="[width:18px] [height:18px] [border-radius:50%] [background:#fdf0ed] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </span>
            {"Open redirect"}
          </span>
          <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [color:#5f6989]">{t("зөвхөн HTTPS")}</span>
          <span className="[position:absolute] [right:-14px] [top:50%] [width:14px] [border-top:2px_dashed_#f3a8a0]" aria-hidden="true" />
        </div>
      </div>
      <div className="lp-rings [padding:14px] [border-radius:28px] [background:#ffffff] [border:1px_solid_#e6eaf5] [box-shadow:0_30px_60px_-36px_rgba(15,26,74,0.35)]">
        <div className="[position:relative] [padding:34px_12px_12px] [border-radius:36px] [background:#ffffff] [border:1.5px_solid_#2b366455]">
          <span className="[position:absolute] [left:12px] [top:9px] [right:12px] [display:flex] [align-items:center] [gap:8px] [font-size:12px] [font-weight:800] [color:#2b3664] [white-space:nowrap] [overflow:hidden]">
            <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.7]">{"06"}</span>
            {t("Хангамжийн гинж ба CI")}
            <span className="[margin-left:auto] [display:flex] [gap:4px]">
              <span className="[padding:1px_6px] [border-radius:6px] [background:#ffffff] [border:1px_solid_#2b366433] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600]">
                {"govulncheck"}
              </span>
              <span className="[padding:1px_6px] [border-radius:6px] [background:#ffffff] [border:1px_solid_#2b366433] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600]">
                {"gosec"}
              </span>
            </span>
          </span>
          <div className="[position:relative] [padding:34px_12px_12px] [border-radius:32px] [background:#fff4e066] [border:1.5px_solid_#9a5a0055]">
            <span className="[position:absolute] [left:12px] [top:9px] [right:12px] [display:flex] [align-items:center] [gap:8px] [font-size:12px] [font-weight:800] [color:#9a5a00] [white-space:nowrap] [overflow:hidden]">
              <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.7]">{"05"}</span>
              {t("Вэб хамгаалалт")}
              <span className="[margin-left:auto] [display:flex] [gap:4px]">
                <span className="[padding:1px_6px] [border-radius:6px] [background:#ffffff] [border:1px_solid_#9a5a0033] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600]">
                  {"CSP"}
                </span>
                <span className="[padding:1px_6px] [border-radius:6px] [background:#ffffff] [border:1px_solid_#9a5a0033] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600]">
                  {"CSRF"}
                </span>
              </span>
            </span>
            <div className="[position:relative] [padding:34px_12px_12px] [border-radius:28px] [background:#ffffff] [border:1.5px_solid_#5b3fc455]">
              <span className="[position:absolute] [left:12px] [top:9px] [right:12px] [display:flex] [align-items:center] [gap:8px] [font-size:12px] [font-weight:800] [color:#5b3fc4] [white-space:nowrap] [overflow:hidden]">
                <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.7]">{"04"}</span>
                {t("Танилт ба session")}
                <span className="[margin-left:auto] [display:flex] [gap:4px]">
                  <span className="[padding:1px_6px] [border-radius:6px] [background:#ffffff] [border:1px_solid_#5b3fc433] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600]">
                    {t("256 бит")}
                  </span>
                </span>
              </span>
              <div className="[position:relative] [padding:34px_12px_12px] [border-radius:24px] [background:color-mix(in_srgb,_var(--site-tint)_40%,_transparent)] [border:1.5px_solid_color-mix(in_srgb,_var(--site-accent)_33%,_transparent)]">
                <span className="[position:absolute] [left:12px] [top:9px] [right:12px] [display:flex] [align-items:center] [gap:8px] [font-size:12px] [font-weight:800] [color:var(--site-accent)] [white-space:nowrap] [overflow:hidden]">
                  <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.7]">{"03"}</span>
                  {"OAuth2 / OIDC"}
                  <span className="[margin-left:auto] [display:flex] [gap:4px]">
                    <span className="[padding:1px_6px] [border-radius:6px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_20%,_transparent)] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600]">
                      {"PKCE"}
                    </span>
                  </span>
                </span>
                <div className="[position:relative] [padding:34px_12px_12px] [border-radius:20px] [background:#ffffff] [border:1.5px_solid_#b23a2655]">
                  <span className="[position:absolute] [left:12px] [top:9px] [right:12px] [display:flex] [align-items:center] [gap:8px] [font-size:12px] [font-weight:800] [color:#b23a26] [white-space:nowrap] [overflow:hidden]">
                    <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.7]">{"02"}</span>
                    {t("Оператор ба аудит")}
                    <span className="[margin-left:auto] [display:flex] [gap:4px]">
                      <span className="[padding:1px_6px] [border-radius:6px] [background:#ffffff] [border:1px_solid_#b23a2633] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600]">
                        {"TOTP"}
                      </span>
                    </span>
                  </span>
                  <div className="[position:relative] [padding:34px_12px_12px] [border-radius:16px] [background:#eaf8f466] [border:1.5px_solid_#0b7a6b55]">
                    <span className="[position:absolute] [left:12px] [top:9px] [right:12px] [display:flex] [align-items:center] [gap:8px] [font-size:12px] [font-weight:800] [color:#0b7a6b] [white-space:nowrap] [overflow:hidden]">
                      <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.7]">{"01"}</span>
                      {t("Өгөгдөл")}
                      <span className="[margin-left:auto] [display:flex] [gap:4px]">
                        <span className="[padding:1px_6px] [border-radius:6px] [background:#ffffff] [border:1px_solid_#0b7a6b33] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600]">
                          {"RLS"}
                        </span>
                      </span>
                    </span>
                    <div className="[padding:16px] [border-radius:14px] [background:linear-gradient(160deg,_#0b7a6b,_#13915f)] [color:#ffffff] [display:flex] [align-items:center] [justify-content:center] [gap:10px]">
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
                        <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
                      </svg>
                      <b className="[font-size:14px]">{"PostgreSQL · dbguard"}</b>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
