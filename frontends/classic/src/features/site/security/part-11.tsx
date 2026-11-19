"use client";

import { useT } from "../t";
// Part 11 of the Security design artboard (landing/Security.dc.html).
export default function Part11() {
  const t = useT();
  return (
    <>
      <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [gap:12px]">
        <div className="[padding:16px] [border-radius:18px] [background:#fdf0ed] [border:1px_solid_#f7d3cb] [display:flex] [flex-direction:column] [gap:10px]">
          <b className="[display:flex] [align-items:center] [gap:8px] [font-size:15px] [color:#b23a26]">
            <span className="[width:24px] [height:24px] [border-radius:50%] [background:color-mix(in_srgb,_#b23a26_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#b23a26_22%,_#ffffff)] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center]">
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
            </span>
            {t("Ганц давхар хамгаалалттай бол")}
          </b>
          <span className="[font-size:13.5px] [color:#2b3664]">{t("Бүх байгууллагын нэхэмжлэл нэг дэлгэцэнд гарна.")}</span>
          <div className="[display:flex] [flex-direction:column] [gap:5px] [padding:10px] [border-radius:12px] [background:rgba(255,255,255,0.6)]">
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:0_10px] [font-size:10.5px] [font-weight:800] [letter-spacing:0.06em] [color:#b23a26]">
              <span>{t("БАЙГУУЛЛАГА")}</span>
              <span>{t("НЭХЭМЖЛЭЛ")}</span>
              <span className="[text-align:right]">{t("ДҮН")}</span>
            </div>
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:7px_10px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [background:#ffffff] [border:1px_solid_#f7d3cb] [color:#2b3664]">
              <span>{t("А ХХК")}</span>
              <span>{"INV-0412"}</span>
              <span className="[text-align:right]">{t("1.2сая")}</span>
            </div>
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:7px_10px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [background:#ffffff] [border:1px_solid_#f7d3cb] [color:#2b3664]">
              <span>{t("Б ХХК")}</span>
              <span>{"INV-0388"}</span>
              <span className="[text-align:right]">{t("860мян")}</span>
            </div>
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:7px_10px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [background:#ffffff] [border:1px_solid_#f7d3cb] [color:#2b3664]">
              <span>{t("В ХХК")}</span>
              <span>{"INV-0371"}</span>
              <span className="[text-align:right]">{t("2.4сая")}</span>
            </div>
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:7px_10px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [background:#ffffff] [border:1px_solid_#f7d3cb] [color:#2b3664]">
              <span>{t("Г ХХК")}</span>
              <span>{"INV-0355"}</span>
              <span className="[text-align:right]">{t("540мян")}</span>
            </div>
          </div>
          <span className="[align-self:flex-start] [padding:3px_10px] [border-radius:9999px] [background:#b23a26] [color:#ffffff] [font-size:11px] [font-weight:800]">
            {t("4 байгууллага · алдагдал")}
          </span>
        </div>
        <div className="[padding:16px] [border-radius:18px] [background:#eaf8f4] [border:1px_solid_#cdede5] [display:flex] [flex-direction:column] [gap:10px]">
          <b className="[display:flex] [align-items:center] [gap:8px] [font-size:15px] [color:#0b7a6b]">
            <span className="[width:24px] [height:24px] [border-radius:50%] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {t("Nexus дээр")}
          </b>
          <span className="[font-size:13.5px] [color:#2b3664]">
            {t("Зөвхөн өөрийн байгууллагын мөр — бусдынх нь RLS-ийн цаана үлдэнэ.")}
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:5px] [padding:10px] [border-radius:12px] [background:rgba(255,255,255,0.6)]">
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:0_10px] [font-size:10.5px] [font-weight:800] [letter-spacing:0.06em] [color:#0b7a6b]">
              <span>{t("БАЙГУУЛЛАГА")}</span>
              <span>{t("НЭХЭМЖЛЭЛ")}</span>
              <span className="[text-align:right]">{t("ДҮН")}</span>
            </div>
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:7px_10px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [background:#ffffff] [border:1px_solid_#cdede5] [color:#0b7a6b] [font-weight:700]">
              <span>{t("А ХХК")}</span>
              <span>{"INV-0412"}</span>
              <span className="[text-align:right]">{t("1.2сая")}</span>
            </div>
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:7px_10px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [background:transparent] [border:1px_dashed_#c9e6d7] [color:#b9c9c1] [text-decoration:line-through]">
              <span>{t("Б ХХК")}</span>
              <span>{"INV-0388"}</span>
              <span className="[text-align:right]">{t("860мян")}</span>
            </div>
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:7px_10px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [background:transparent] [border:1px_dashed_#c9e6d7] [color:#b9c9c1] [text-decoration:line-through]">
              <span>{t("В ХХК")}</span>
              <span>{"INV-0371"}</span>
              <span className="[text-align:right]">{t("2.4сая")}</span>
            </div>
            <div className="[display:grid] [grid-template-columns:1.1fr_1fr_0.8fr] [gap:8px] [padding:7px_10px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [background:transparent] [border:1px_dashed_#c9e6d7] [color:#b9c9c1] [text-decoration:line-through]">
              <span>{t("Г ХХК")}</span>
              <span>{"INV-0355"}</span>
              <span className="[text-align:right]">{t("540мян")}</span>
            </div>
          </div>
          <span className="[align-self:flex-start] [padding:3px_10px] [border-radius:9999px] [background:#0b7a6b] [color:#ffffff] [font-size:11px] [font-weight:800]">
            {t("1 байгууллага · RLS")}
          </span>
        </div>
      </div>
      <span className="[display:flex] [align-items:center] [gap:8px] [padding:10px_12px] [border-radius:12px] [background:var(--site-tint)] [font-size:13px] [color:#2b3664]">
        <span className="[color:var(--site-accent)] [display:flex]">
          <svg
            aria-hidden="true"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 16v-4M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
          </svg>
        </span>
        {t("Байгууллагагүй ажил (нэвтрэлт, OAuth callback) тусдаа нэвтрэх role-оор явна — цоорхой биш, зориулалтын зам.")}
      </span>
    </>
  );
}
