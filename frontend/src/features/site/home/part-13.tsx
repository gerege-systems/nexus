"use client";

import { useT } from "../t";
// Part 13 of the Home design artboard (landing/Home.dc.html).
export default function Part13() {
  const t = useT();
  return (
    <div className="[display:flex] [justify-content:space-between] [align-items:flex-end] [gap:16px] [flex-wrap:wrap]">
      <div className="[display:flex] [flex-direction:column] [gap:14px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#e8f0fd] [color:#1869eb] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {t("ПЛАТФОРМЫГ СУДЛАХ")}
        </span>
        <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
          {t("Хэсэг бүрийг")}
          <br />
          <span className="[color:#1869eb]">{t("дэлгэрэнгүй харах")}</span>
        </h2>
      </div>
    </div>
  );
}
