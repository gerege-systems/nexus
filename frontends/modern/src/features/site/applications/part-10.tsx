"use client";

import { useT } from "../t";
// Part 10 of the Applications design artboard (landing/Apps.dc.html).
export default function Part10() {
  const t = useT();
  return (
    <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:30px] [padding:28px] [display:flex] [flex-direction:column] [gap:20px]">
      <div className="[display:flex] [flex-direction:column] [gap:12px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {"MINI APP"}
        </span>
        <h2 className="lp-h2 [margin:0] [font-size:31px] [font-weight:800] [letter-spacing:-0.035em] [line-height:1.12]">
          {t("Бусдын аппыг дотроо,")}
          <br />
          <span className="[color:var(--site-accent)]">{t("өөрийгөө бусдын дотор")}</span>
        </h2>
      </div>
      <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [gap:14px]">
        <div className="[display:flex] [flex-direction:column] [gap:12px]">
          <div className="[border-radius:22px] [background:var(--site-tint)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_20%,_transparent)] [padding:12px] [display:flex] [flex-direction:column] [gap:10px]">
            <div className="[display:flex] [align-items:center] [gap:8px]">
              <span className="[display:flex] [gap:4px]">
                <span className="[width:7px] [height:7px] [border-radius:50%] [background:#ef4444]" />
                <span className="[width:7px] [height:7px] [border-radius:50%] [background:#f59e0b]" />
                <span className="[width:7px] [height:7px] [border-radius:50%] [background:#22c55e]" />
              </span>
              <b className="[font-size:11.5px] [color:var(--site-accent)] [white-space:nowrap]">{t("Nexus бүрхүүл")}</b>
              <span className="[margin-left:auto] [padding:2px_9px] [border-radius:9999px] [background:var(--site-accent)] [color:#ffffff] [font-size:11px] [font-weight:800]">
                {"Host"}
              </span>
            </div>
            <div className="[position:relative] [background:#ffffff] [border:2px_dashed_color-mix(in_srgb,_var(--site-accent)_40%,_transparent)] [border-radius:14px] [padding:18px_12px] [display:flex] [flex-direction:column] [align-items:center] [gap:8px]">
              <span className="[width:40px] [height:40px] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M3 4h18v12H3zM8 20h8M12 16v4" />
                </svg>
              </span>
              <b className="[font-size:14px] [font-weight:800]">{t("Таны вэб апп")}</b>
              <span className="[display:flex] [gap:5px]">
                <span className="[width:34px] [height:5px] [border-radius:3px] [background:#eceff7]" />
                <span className="[width:22px] [height:5px] [border-radius:3px] [background:#eceff7]" />
              </span>
            </div>
          </div>
          <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
            <b className="[color:var(--site-accent)]">{"Host:"}</b>
            {t(" https апп бүрхүүл дотор frame-ээр нээгдэнэ. SSO client ба scope-оор launch токен авна — хэрэглэгч дахин нэвтрэхгүй.")}
          </span>
        </div>
        <div className="[display:flex] [flex-direction:column] [gap:12px]">
          <div className="[border-radius:22px] [background:#eaf8f4] [border:1px_solid_#0b7a6b33] [padding:12px] [display:flex] [flex-direction:column] [gap:10px]">
            <div className="[display:flex] [align-items:center] [gap:8px]">
              <span className="[display:flex] [gap:4px]">
                <span className="[width:7px] [height:7px] [border-radius:50%] [background:#ef4444]" />
                <span className="[width:7px] [height:7px] [border-radius:50%] [background:#f59e0b]" />
                <span className="[width:7px] [height:7px] [border-radius:50%] [background:#22c55e]" />
              </span>
              <b className="[font-size:11.5px] [color:#0b7a6b] [white-space:nowrap]">{t("Telegram · банк · Nexus")}</b>
              <span className="[margin-left:auto] [padding:2px_9px] [border-radius:9999px] [background:#0b7a6b] [color:#ffffff] [font-size:11px] [font-weight:800]">
                {"Guest"}
              </span>
            </div>
            <div className="[position:relative] [background:#ffffff] [border:2px_dashed_#0b7a6b66] [border-radius:14px] [padding:18px_12px] [display:flex] [flex-direction:column] [align-items:center] [gap:8px]">
              <span className="[width:40px] [height:40px] [border-radius:12px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M12 12V5M12 12l-6 3.5M12 12l6 3.5" />
                </svg>
              </span>
              <b className="[font-size:14px] [font-weight:800]">{t("Nexus дотор нь")}</b>
              <span className="[display:flex] [gap:5px]">
                <span className="[width:34px] [height:5px] [border-radius:3px] [background:#eceff7]" />
                <span className="[width:22px] [height:5px] [border-radius:3px] [background:#eceff7]" />
              </span>
            </div>
          </div>
          <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
            <b className="[color:#0b7a6b]">{"Guest:"}</b>
            {t(" Telegram-ийн initData-г HMAC-аар, OIDC id_token-ийг JWKS-ээр шалгаж нэвтрүүлнэ.")}
          </span>
        </div>
      </div>
      <div className="[margin-top:auto] [padding:16px] [border-radius:20px] [background:#f6f8fc] [border:1px_solid_#eceff7] [display:flex] [flex-direction:column] [gap:12px]">
        <b className="[font-size:11.5px] [letter-spacing:0.1em] [color:#5f6989]">{"HOST LAUNCH"}</b>
        <div className="[display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:6px] [align-items:center]">
          <div className="[position:relative] [display:flex] [flex-direction:column] [align-items:center] [gap:6px]">
            <span className="[width:38px] [height:38px] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
              </svg>
            </span>
            <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#2b3664]">
              {"SSO client"}
            </span>
            <span
              className="[position:absolute] [left:calc(50%_+_24px)] [right:calc(-50%_+_24px)] [top:19px] [border-top:2px_dashed_#cfe1fb]"
              aria-hidden="true"
            />
          </div>
          <div className="[position:relative] [display:flex] [flex-direction:column] [align-items:center] [gap:6px]">
            <span className="[width:38px] [height:38px] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M4 6h16M4 12h10M4 18h6" />
              </svg>
            </span>
            <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#2b3664]">{"scope"}</span>
            <span
              className="[position:absolute] [left:calc(50%_+_24px)] [right:calc(-50%_+_24px)] [top:19px] [border-top:2px_dashed_#cfe1fb]"
              aria-hidden="true"
            />
          </div>
          <div className="[position:relative] [display:flex] [flex-direction:column] [align-items:center] [gap:6px]">
            <span className="[width:38px] [height:38px] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10.8 12.2L20 3M16 7l3 3" />
              </svg>
            </span>
            <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#2b3664]">
              {t("launch токен")}
            </span>
            <span
              className="[position:absolute] [left:calc(50%_+_24px)] [right:calc(-50%_+_24px)] [top:19px] [border-top:2px_dashed_#cfe1fb]"
              aria-hidden="true"
            />
          </div>
          <div className="[position:relative] [display:flex] [flex-direction:column] [align-items:center] [gap:6px]">
            <span className="[width:38px] [height:38px] [border-radius:12px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M3 4h18v16H3zM3 9h18" />
              </svg>
            </span>
            <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600] [color:#2b3664]">{"frame"}</span>
          </div>
        </div>
        <b className="[font-size:11.5px] [letter-spacing:0.1em] [color:#5f6989]">{t("GUEST ШАЛГАЛТ")}</b>
        <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
          <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:6px_10px] [border-radius:10px] [background:#ffffff] [border:1px_solid_#cdede5] [font-size:12px] [font-weight:700] [color:#2b3664]">
            {"Telegram initData"}
            <span className="[color:#9aa6cf]">{"→"}</span>
            <span className="[font-family:var(--font-landing-mono)] [color:#0b7a6b]">{"HMAC"}</span>
            <span className="[color:#22c55e]">{"✓"}</span>
          </span>
          <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:6px_10px] [border-radius:10px] [background:#ffffff] [border:1px_solid_#cdede5] [font-size:12px] [font-weight:700] [color:#2b3664]">
            {"OIDC id_token"}
            <span className="[color:#9aa6cf]">{"→"}</span>
            <span className="[font-family:var(--font-landing-mono)] [color:#0b7a6b]">{"JWKS"}</span>
            <span className="[color:#22c55e]">{"✓"}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
