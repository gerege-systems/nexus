"use client";

import { useT } from "../t";
// Part 3 of the Identity design artboard (landing/Identity.dc.html).
export default function Part3() {
  const t = useT();
  return (
    <>
      <div className="[display:flex] [flex-direction:column] [gap:14px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#f4f0fe] [color:#5b3fc4] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {t("ПЛАТФОРМ ӨӨРӨӨ IdP")}
        </span>
        <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
          {t("Нэг нэвтрэлтээр")}
          <br />
          <span className="[color:var(--site-accent)]">{t("бусад систем ч орно")}</span>
        </h2>
        <p className="[margin:0] [max-width:680px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
          {t(
            "Nexus бол OAuth2 Authorization Server ба OpenID Connect Provider. Зарласан бүхэн нь ажилладаг — Grafana, Nexus-ийн бусад суулгацууд ч энэ рэйлээр нэвтэрдэг.",
          )}
        </p>
      </div>
      <div className="lp-2 [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#ffffff_0%,_#f6f2ff_60%,_#ece4fe_100%)] [border:1px_solid_#e4dbfb] [border-radius:30px] [padding:30px] [display:grid] [grid-template-columns:minmax(0,_0.9fr)_60px_minmax(0,_1.2fr)_80px_minmax(0,_1.1fr)] [align-items:center] [gap:0]">
        <div className="[align-self:stretch] [padding:18px] [border-radius:22px] [background:#ffffff] [border:1px_solid_#e4dbfb] [display:flex] [flex-direction:column] [gap:12px] [box-shadow:0_18px_36px_-26px_rgba(91,63,196,0.5)]">
          <div className="[display:flex] [align-items:center] [gap:10px]">
            <span className="[width:42px] [height:42px] [flex:none] [border-radius:14px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
            <div className="[display:flex] [flex-direction:column]">
              <b className="[font-size:17px] [font-weight:800]">{t("Нэг session")}</b>
              <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">{"session_token"}</span>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <span className="[display:flex] [align-items:center] [gap:9px] [padding:7px_9px] [border-radius:11px] [background:#f6f8fc] [border:1px_solid_#eceff7] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[width:24px] [height:24px] [flex:none] [border-radius:8px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
              </span>
              {"e-ID"}
              <span className="[margin-left:auto] [color:#22c55e]">{"✓"}</span>
            </span>
            <span className="[display:flex] [align-items:center] [gap:9px] [padding:7px_9px] [border-radius:11px] [background:#f6f8fc] [border:1px_solid_#eceff7] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[width:24px] [height:24px] [flex:none] [border-radius:8px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M21 12a9 9 0 1 1-3-6.7M21 12h-9" />
                </svg>
              </span>
              {"Google"}
              <span className="[margin-left:auto] [color:#22c55e]">{"✓"}</span>
            </span>
            <span className="[display:flex] [align-items:center] [gap:9px] [padding:7px_9px] [border-radius:11px] [background:#f6f8fc] [border:1px_solid_#eceff7] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[width:24px] [height:24px] [flex:none] [border-radius:8px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M8 8l-5 4 5 4M16 8l5 4-5 4" />
                </svg>
              </span>
              {"OIDC"}
              <span className="[margin-left:auto] [color:#22c55e]">{"✓"}</span>
            </span>
            <span className="[display:flex] [align-items:center] [gap:9px] [padding:7px_9px] [border-radius:11px] [background:#f6f8fc] [border:1px_solid_#eceff7] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[width:24px] [height:24px] [flex:none] [border-radius:8px] [background:color-mix(in_srgb,_#334155_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#334155_22%,_#ffffff)] [color:#334155] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10.8 12.2L20 3M16 7l3 3" />
                </svg>
              </span>
              {t("Нууц үг")}
              <span className="[margin-left:auto] [color:#22c55e]">{"✓"}</span>
            </span>
          </div>
          <span className="[margin-top:auto] [padding:8px_10px] [border-radius:10px] [background:var(--site-tint)] [font-size:11.5px] [font-weight:700] [color:var(--site-accent)] [text-align:center]">
            {t("256 бит · 12 ц · 90 мин")}
          </span>
        </div>
        <div className="[height:2px] [border-top:2px_dashed_#b9a5f2] [position:relative]" aria-hidden="true">
          <span className="[position:absolute] [right:-2px] [top:-7px] [color:#5b3fc4] [font-size:12px]">{"▶"}</span>
        </div>
        <div className="[position:relative] [align-self:stretch] [justify-content:center] [padding:22px] [border-radius:24px] [background:linear-gradient(160deg,_#6b4fe0,_#4a2fb8)] [color:#ffffff] [display:flex] [flex-direction:column] [gap:12px] [box-shadow:0_24px_50px_-24px_rgba(91,63,196,0.8)]">
          <div className="[display:flex] [align-items:center] [gap:10px]">
            <span className="[width:42px] [height:42px] [border-radius:14px] [background:rgba(255,255,255,0.18)] [display:flex] [align-items:center] [justify-content:center]">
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
            <b className="[font-size:20px] [font-weight:800]">{"OIDC provider"}</b>
          </div>
          <span className="[font-size:12.5px] [color:#e4dcff] [line-height:1.5]">
            {t("OAuth2 Authorization Server ба OpenID Connect Provider")}
          </span>
          <div className="[display:grid] [grid-template-columns:repeat(2,_minmax(0,_1fr))] [gap:6px]">
            <span className="[padding:6px_8px] [border-radius:9px] [background:rgba(255,255,255,0.14)] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:600] [text-align:center] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"authorization_code"}
            </span>
            <span className="[padding:6px_8px] [border-radius:9px] [background:rgba(255,255,255,0.14)] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:600] [text-align:center] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"refresh_token"}
            </span>
            <span className="[padding:6px_8px] [border-radius:9px] [background:rgba(255,255,255,0.14)] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:600] [text-align:center] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"client_credentials"}
            </span>
            <span className="[padding:6px_8px] [border-radius:9px] [background:rgba(255,255,255,0.14)] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:600] [text-align:center] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              {"id_token"}
            </span>
          </div>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#d6cbff]">{"/.well-known/jwks.json"}</span>
        </div>
        <div className="[height:240px]" aria-hidden="true">
          <svg className="[display:block]" aria-hidden="true" width="100%" height="100%" viewBox="0 0 100 300" preserveAspectRatio="none">
            <path
              d="M0 150 C50 150 50 50 100 50 M0 150 H100 M0 150 C50 150 50 250 100 250"
              fill="none"
              stroke="#b9a5f2"
              strokeWidth="1.6"
              strokeDasharray="5 4"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
        <div className="[align-self:stretch] [display:flex] [flex-direction:column] [justify-content:space-between] [gap:12px]">
          <div className="[flex:1] [padding:14px_16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:12px] [box-shadow:0_10px_22px_-18px_rgba(15,26,74,0.4)]">
            <span className="[width:40px] [height:40px] [flex:none] [border-radius:12px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
              </svg>
            </span>
            <b className="[font-size:14px] [font-weight:800]">{"Grafana"}</b>
            <span
              className="nx-led [margin-left:auto] [width:8px] [height:8px] [border-radius:50%] [background:#22c55e]"
              aria-hidden="true"
            />
          </div>
          <div className="[flex:1] [padding:14px_16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:12px] [box-shadow:0_10px_22px_-18px_rgba(15,26,74,0.4)]">
            <span className="[width:40px] [height:40px] [flex:none] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M12 12V5M12 12l-6 3.5M12 12l6 3.5M12 5a2 2 0 1 0 0-.01M6 15.5a2 2 0 1 0 0-.01M18 15.5a2 2 0 1 0 0-.01" />
              </svg>
            </span>
            <b className="[font-size:14px] [font-weight:800]">{t("Nexus-ийн бусад суулгац")}</b>
            <span
              className="nx-led [margin-left:auto] [width:8px] [height:8px] [border-radius:50%] [background:#22c55e]"
              aria-hidden="true"
            />
          </div>
          <div className="[flex:1] [padding:14px_16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [align-items:center] [gap:12px] [box-shadow:0_10px_22px_-18px_rgba(15,26,74,0.4)]">
            <span className="[width:40px] [height:40px] [flex:none] [border-radius:12px] [background:color-mix(in_srgb,_#0f9e8a_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0f9e8a_22%,_#ffffff)] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M8 8l-5 4 5 4M16 8l5 4-5 4" />
              </svg>
            </span>
            <b className="[font-size:14px] [font-weight:800]">{t("Таны бүртгүүлсэн клиент")}</b>
            <span
              className="nx-led [margin-left:auto] [width:8px] [height:8px] [border-radius:50%] [background:#22c55e]"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </>
  );
}
