"use client";

import { useT } from "../t";
// Part 6 of the Applications design artboard (landing/Apps.dc.html).
export default function Part6() {
  const t = useT();
  return (
    <div className="[display:flex] [flex-direction:column] [gap:14px]">
      <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#f4f0fe] [color:#5b3fc4] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
        {t("ГАРЫН ҮСЭГ")}
      </span>
      <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
        {t("Хоёр рэйл,")}
        <br />
        <span className="[color:var(--site-accent)]">{t("нэг баримтын сан")}</span>
      </h2>
      <p className="[margin:0] [max-width:680px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
        {t("App nexus.Signer-ээс асууна — аль рэйлээр зурахыг платформ мэднэ. Байгууллага HSM-ийг бодлогоосоо бүрмөсөн унтрааж болно.")}
      </p>
    </div>
  );
}
