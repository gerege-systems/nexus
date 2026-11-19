"use client";

import { useT } from "../t";
// Part 4 of the Identity design artboard (landing/Identity.dc.html).
export default function Part4() {
  const t = useT();
  return (
    <>
      <div className="lp-4 [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:14px]">
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span
            className="[position:absolute] [left:0] [right:0] [top:0] [height:3px] [background:var(--site-accent)]"
            aria-hidden="true"
          />
          <div className="[display:flex] [justify-content:space-between] [align-items:center]">
            <span className="[width:40px] [height:40px] [border-radius:13px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
              </svg>
            </span>
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#9aa6cf]">{"01"}</span>
          </div>
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)] [background:var(--site-tint)] [padding:3px_8px] [border-radius:6px]">
            {"authorization_code"}
          </code>
          <b className="[font-size:16px] [font-weight:800]">{t("PKCE заавал")}</b>
          <span className="[font-size:13px] [color:#4a5272]">{t("Хэрэглэгчийн нэвтрэлт")}</span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[position:absolute] [left:0] [right:0] [top:0] [height:3px] [background:#5b3fc4]" aria-hidden="true" />
          <div className="[display:flex] [justify-content:space-between] [align-items:center]">
            <span className="[width:40px] [height:40px] [border-radius:13px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />
              </svg>
            </span>
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#9aa6cf]">{"02"}</span>
          </div>
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
            {"refresh_token"}
          </code>
          <b className="[font-size:16px] [font-weight:800]">{t("Эргэлт + давталт илрүүлэх")}</b>
          <span className="[font-size:13px] [color:#4a5272]">{t("Хулгайлсан token ажиллахгүй")}</span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[position:absolute] [left:0] [right:0] [top:0] [height:3px] [background:#9a5a00]" aria-hidden="true" />
          <div className="[display:flex] [justify-content:space-between] [align-items:center]">
            <span className="[width:40px] [height:40px] [border-radius:13px] [background:#fff4e0] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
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
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#9aa6cf]">{"03"}</span>
          </div>
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#9a5a00] [background:#fff4e0] [padding:3px_8px] [border-radius:6px]">
            {"client_credentials"}
          </code>
          <b className="[font-size:16px] [font-weight:800]">{t("Машин хоорондын дуудлага")}</b>
          <span className="[font-size:13px] [color:#4a5272]">{t("Хүнгүй систем")}</span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[position:absolute] [left:0] [right:0] [top:0] [height:3px] [background:#0b7a6b]" aria-hidden="true" />
          <div className="[display:flex] [justify-content:space-between] [align-items:center]">
            <span className="[width:40px] [height:40px] [border-radius:13px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M9 14l2 2 4-4" />
              </svg>
            </span>
            <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#9aa6cf]">{"04"}</span>
          </div>
          <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0b7a6b] [background:#eaf8f4] [padding:3px_8px] [border-radius:6px]">
            {"id_token"}
          </code>
          <b className="[font-size:16px] [font-weight:800]">{"RS256 JWT"}</b>
          <span className="[font-size:13px] [color:#4a5272]">{"/.well-known/jwks.json"}</span>
        </div>
      </div>
      <div className="lp-2 [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:24px] [display:grid] [grid-template-columns:minmax(0,_0.8fr)_minmax(0,_2fr)] [gap:28px] [align-items:center]">
        <div className="[display:flex] [gap:14px] [align-items:center]">
          <span className="[width:46px] [height:46px] [flex:none] [border-radius:15px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="22"
              height="22"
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
          <div className="[display:flex] [flex-direction:column] [gap:4px]">
            <b className="[font-size:20px] [font-weight:800]">{t("Token-ий насжилт")}</b>
            <span className="[font-size:13.5px] [color:#4a5272]">{t("Богино access — цуцлалт хурдан хүрнэ")}</span>
          </div>
        </div>
        <div className="[display:flex] [flex-direction:column] [gap:14px]">
          <div className="[display:grid] [grid-template-columns:70px_minmax(0,_1fr)_90px] [gap:12px] [align-items:center]">
            <span className="[font-size:13px] [font-weight:800] [color:var(--site-accent)]">{"Access"}</span>
            <span className="[position:relative] [height:12px] [border-radius:6px] [background:#f1f4fa] [display:block]" aria-hidden="true">
              <span className="[position:absolute] [left:0] [top:0] [bottom:0] [width:4%] [min-width:14px] [border-radius:6px] [background:linear-gradient(90deg,_var(--site-accent),_color-mix(in_srgb,_var(--site-accent)_67%,_transparent))]" />
            </span>
            <b className="[font-size:18px] [font-weight:800] [text-align:right] [color:var(--site-accent)]">{t("1 цаг")}</b>
          </div>
          <div className="[display:grid] [grid-template-columns:70px_minmax(0,_1fr)_90px] [gap:12px] [align-items:center]">
            <span className="[font-size:13px] [font-weight:800] [color:#5b3fc4]">{"Refresh"}</span>
            <span className="[position:relative] [height:12px] [border-radius:6px] [background:#f1f4fa] [display:block]" aria-hidden="true">
              <span className="[position:absolute] [left:0] [top:0] [bottom:0] [width:100%] [min-width:14px] [border-radius:6px] [background:linear-gradient(90deg,_#5b3fc4,_#5b3fc4aa)]" />
            </span>
            <b className="[font-size:18px] [font-weight:800] [text-align:right] [color:#5b3fc4]">{t("30 хоног")}</b>
          </div>
        </div>
      </div>
    </>
  );
}
