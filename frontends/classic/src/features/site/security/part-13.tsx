"use client";

import { useT } from "../t";
// Part 13 of the Security design artboard (landing/Security.dc.html).
export default function Part13() {
  const t = useT();
  return (
    <div className="[display:flex] [justify-content:space-between] [align-items:flex-end] [gap:16px] [flex-wrap:wrap]">
      <div className="[display:flex] [flex-direction:column] [gap:10px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#fdf0ed] [color:#b23a26] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {t("36 ХЯНАЛТ")}
        </span>
        <h2 className="lp-h2 [margin:0] [font-size:38px] [font-weight:800] [letter-spacing:-0.035em]">
          {t("6 давхарга · ")}
          <span className="[color:var(--site-accent)]">{t("кодод хэрэгжсэн")}</span>
        </h2>
      </div>
      <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
          <span className="[width:8px] [height:8px] [border-radius:50%] [background:#7c5ce6]" />
          {t("Танилт ба session")}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
          <span className="[width:8px] [height:8px] [border-radius:50%] [background:var(--site-accent)]" />
          {"OAuth2 / OIDC"}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
          <span className="[width:8px] [height:8px] [border-radius:50%] [background:#0f9e8a]" />
          {t("Өгөгдөл")}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
          <span className="[width:8px] [height:8px] [border-radius:50%] [background:#e58a00]" />
          {t("Вэб хамгаалалт")}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
          <span className="[width:8px] [height:8px] [border-radius:50%] [background:#d4442f]" />
          {t("Оператор ба аудит")}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
          <span className="[width:8px] [height:8px] [border-radius:50%] [background:#334155]" />
          {t("Хангамжийн гинж ба CI")}
        </span>
      </div>
    </div>
  );
}
