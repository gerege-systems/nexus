"use client";

import { useT } from "../t";
// Part 5 of the Security design artboard (landing/Security.dc.html).
export default function Part5() {
  const t = useT();
  return (
    <div className="[display:flex] [flex-direction:column] [gap:16px]">
      <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
        {t("ДЭЛХИЙН СТАНДАРТ")}
      </span>
      <h2 className="lp-h2 [margin:0] [font-size:36px] [font-weight:800] [letter-spacing:-0.035em] [line-height:1.12]">
        {t("Аюулгүй байдал")}
        <br />
        <span className="[color:var(--site-accent)]">{t("дэлхийн жишгээр")}</span>
      </h2>
      <p className="[margin:0] [font-size:16px] [color:#2b3664] [line-height:1.65]">
        {t("Nexus-ийн хамгаалалт нь дотооддоо зохиосон дүрэм биш — олон улсад хүлээн зөвшөөрөгдсөн жишгийг кодод буулгасан хэрэгжилт юм.")}
      </p>
      <div className="[display:flex] [flex-direction:column] [gap:10px]">
        <div className="[display:grid] [grid-template-columns:40px_minmax(0,_1fr)] [gap:12px] [align-items:start] [padding:12px_14px] [border-radius:16px] [background:#ffffff] [border:1px_solid_#e6eaf5]">
          <span className="[width:40px] [height:40px] [border-radius:12px] [background:#fff1f3] [border:1px_solid_#d4442f22] [color:#d4442f] [display:flex] [align-items:center] [justify-content:center]">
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
              <path d="M3 4h18v16H3zM3 9h18" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:14px] [font-weight:800]">{t("Вэб")}</b>
            <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
              {t("OWASP Top 10-ын гол эрсдэлүүдийг (CSP, CSRF, clickjacking, open redirect) хаана.")}
            </span>
          </span>
        </div>
        <div className="[display:grid] [grid-template-columns:40px_minmax(0,_1fr)] [gap:12px] [align-items:start] [padding:12px_14px] [border-radius:16px] [background:#ffffff] [border:1px_solid_#e6eaf5]">
          <span className="[width:40px] [height:40px] [border-radius:12px] [background:#eef4ff] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_13%,_transparent)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
          <span className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:14px] [font-weight:800]">{t("Танилт")}</b>
            <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
              {t(
                "OAuth 2.0-ийн аюулгүй байдлын шилдэг практик ба OpenID Connect-ийн дагуу PKCE, refresh token эргэлт, RS256 гарын үсэгтэй id_token-оор ажиллана.",
              )}
            </span>
          </span>
        </div>
        <div className="[display:grid] [grid-template-columns:40px_minmax(0,_1fr)] [gap:12px] [align-items:start] [padding:12px_14px] [border-radius:16px] [background:#ffffff] [border:1px_solid_#e6eaf5]">
          <span className="[width:40px] [height:40px] [border-radius:12px] [background:#ecfbf4] [border:1px_solid_#0f9e8a22] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center]">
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
          <span className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:14px] [font-weight:800]">{t("Өгөгдөл")}</b>
            <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
              {t("«Defense in depth» зарчмаар давхар ханатай — нэг давхарга алдвал дараагийнх нь барина.")}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
