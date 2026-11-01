"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 2 of the Applications design artboard (landing/Apps.dc.html).
export default function Part2() {
  const t = useT();
  return (
    <div className="[display:flex] [flex-direction:column] [gap:18px]">
      <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
        {"APP STORE"}
      </span>
      <h1 className="lp-h1 [margin:0] [font-size:44px] [font-weight:800] [letter-spacing:-0.045em] [line-height:1.06]">
        {t("Хоосон цөм.")}
        <br />
        <span className="[color:var(--site-accent)]">{t("Хэрэгтэй апп нь каталогоос ирнэ.")}</span>
      </h1>
      <p className="[margin:0] [max-width:540px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
        {t(
          "Nexus бизнесийн аппгүйгээр ачаалдаг. Апп бүр гарын үсэгтэй каталогоор ирж, хэрэгтэй газраа л суулгагдана. Суулгаагүй аппын зам 403 буцаана.",
        )}
      </p>
      <div className="[display:flex] [gap:10px] [flex-wrap:wrap]">
        <Link
          className="[height:52px] [padding:0_24px] [border-radius:9999px] [background:linear-gradient(180deg,_var(--site-accent-2),_var(--site-accent))] [color:#ffffff] [font-size:15px] [font-weight:700] [display:flex] [align-items:center] [box-shadow:0_10px_24px_rgba(24,105,235,0.3)]"
          href="/developers"
        >
          {t("App бичих")}
        </Link>
        <Link
          className="[height:52px] [padding:0_22px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:15px] [font-weight:700] [display:flex] [align-items:center]"
          href="/subsystems#core"
        >
          {t("Цөмд бэлэн чадвар")}
        </Link>
      </div>
    </div>
  );
}
