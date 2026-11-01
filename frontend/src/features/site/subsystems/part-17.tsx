"use client";

import { useT } from "../t";
// Part 17 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part17() {
  const t = useT();
  return (
    <div className="[display:flex] [flex-direction:column] [gap:14px]">
      <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
        {t("ЦӨМД БЭЛЭН")}
      </span>
      <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
        {t("Цөмд бэлэн зургаан том чадвар")}
      </h2>
      <p className="[margin:0] [max-width:680px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
        {t("Апп бүр эдгээрийг дахин бичихгүй — Nexus-ээс шууд авна.")}
      </p>
    </div>
  );
}
