"use client";

import { useT } from "../t";
// Part 10 of the Home design artboard (landing/Home.dc.html).
export default function Part10() {
  const t = useT();
  return (
    <div className="[display:flex] [flex-direction:column] [gap:14px]">
      <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
        {t("ХЭНД ЗОРИУЛСАН")}
      </span>
      <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
        {t("Нэг платформ — дөрвөн өнцгөөс")}
      </h2>
    </div>
  );
}
