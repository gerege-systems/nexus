"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 7 of the Home design artboard (landing/Home.dc.html).
export default function Part7() {
  const t = useT();
  return (
    <div className="[display:flex] [justify-content:space-between] [align-items:flex-end] [gap:20px] [flex-wrap:wrap]">
      <div className="[display:flex] [flex-direction:column] [gap:14px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#e8f0fd] [color:#1869eb] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {t("NEXUS-ИЙГ ТОЙРСОН ҮЙЛЧИЛГЭЭ")}
        </span>
        <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
          {t("Нэг платформ, зургаан хаяг")}
        </h2>
        <p className="[margin:0] [max-width:680px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
          {t(
            "Nexus бол ганц сайт биш. Хэсэг бүр өөрийн хаягтай, өөрийн хамгаалалттай — тиймээс нэг нь унавал нөгөө нь хамт унахгүй, нэг cookie бүх хаалгыг онгойлгохгүй.",
          )}
        </p>
      </div>
      <Link className="[font-size:14px] [font-weight:700]" href="/subsystems">
        {t("Бүх дэд систем →")}
      </Link>
    </div>
  );
}
