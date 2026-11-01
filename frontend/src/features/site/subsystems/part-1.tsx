"use client";

import { useT } from "../t";
// Part 1 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part1() {
  const t = useT();
  return (
    <section className="[position:relative] [padding:64px_20px_0]">
      <div
        className="lp-water [position:absolute] [left:50%] [top:24px] [transform:translateX(-50%)] [font-size:220px] [font-weight:800] [letter-spacing:-0.05em] [color:#e6ecf9] [white-space:nowrap] [line-height:1] [pointer-events:none] [user-select:none]"
        aria-hidden="true"
      >
        {"SERVICES"}
      </div>
      <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:18px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {t("NEXUS-ИЙГ ТОЙРСОН ҮЙЛЧИЛГЭЭ")}
        </span>
        <h1 className="lp-h1 [margin:0] [font-size:56px] [font-weight:800] [letter-spacing:-0.045em] [line-height:1.05]">
          {t("Нэг платформ,")}
          <br />
          <span className="[color:var(--site-accent)]">{t("зургаан хаяг")}</span>
        </h1>
        <p className="[margin:0] [max-width:680px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
          {t(
            "Nexus бол ганц сайт биш. Хэсэг бүр өөрийн хаягтай, өөрийн хамгаалалттай — тиймээс нэг нь унавал нөгөө нь хамт унахгүй, нэг cookie бүх хаалгыг онгойлгохгүй.",
          )}
        </p>
      </div>
    </section>
  );
}
