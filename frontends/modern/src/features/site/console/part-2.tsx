"use client";

import { useT } from "../t";
// Part 2 of the Console design artboard (landing/Console.dc.html).
export default function Part2() {
  const t = useT();
  return (
    <div className="[display:flex] [flex-direction:column] [gap:18px]">
      <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#fff4e0] [color:#9a5a00] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
        {t("ОПЕРАТОРЫН КОНСОЛ")}
      </span>
      <h1 className="lp-h1 [margin:0] [font-size:48px] [font-weight:800] [letter-spacing:-0.045em] [line-height:1.06]">
        {t("Суулгацыг удирдах")}
        <br />
        <span className="[color:var(--site-accent)]">{t("тусдаа ертөнц")}</span>
      </h1>
      <p className="[margin:0] [max-width:520px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
        {t("Байгууллага, квот, тохиргоо, нөөц, deploy — нэг консолоос. Хэрэглэгчийн нэвтрэлтээс бүрэн тусдаа.")}
      </p>
      <div className="[flex:1] [display:flex] [flex-direction:column] [gap:10px]">
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [flex:1] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:18px] [padding:14px_16px] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:44px] [height:44px] [flex:none] [border-radius:14px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [box-shadow:none] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:15px] [font-weight:800]">{t("Тусдаа хаалга")}</b>
            <span className="[font-size:12.5px] [color:#4a5272]">{t("admin.nexus.gerege.net · cp_session · 8 цаг")}</span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [flex:1] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:18px] [padding:14px_16px] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:44px] [height:44px] [flex:none] [border-radius:14px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [box-shadow:none] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="19"
              height="19"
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
          <span className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:15px] [font-weight:800]">{t("Хоёр дахь хүчин зүйл заавал")}</b>
            <span className="[font-size:12.5px] [color:#4a5272]">{t("TOTP — нууц үг дангаараа хангалтгүй")}</span>
          </span>
        </div>
        <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [flex:1] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:18px] [padding:14px_16px] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:44px] [height:44px] [flex:none] [border-radius:14px] [background:color-mix(in_srgb,_#d4442f_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#d4442f_22%,_#ffffff)] [color:#d4442f] [box-shadow:none] [display:flex] [align-items:center] [justify-content:center]">
            <svg
              aria-hidden="true"
              width="19"
              height="19"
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
          <span className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:15px] [font-weight:800]">{t("Impersonation — хяналттай")}</b>
            <span className="[font-size:12.5px] [color:#4a5272]">{t("Шалтгаантай, хугацаа хязгаартай, бүртгэгдэнэ")}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
