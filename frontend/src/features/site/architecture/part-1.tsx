"use client";

import { useT } from "../t";
// Part 1 of the Architecture design artboard (landing/Architecture.dc.html).
export default function Part1() {
  const t = useT();
  return (
    <section className="[position:relative] [padding:56px_20px_0]">
      <div
        className="lp-water [position:absolute] [left:50%] [top:24px] [transform:translateX(-50%)] [font-size:220px] [font-weight:800] [letter-spacing:-0.05em] [color:#e6ecf9] [white-space:nowrap] [line-height:1] [pointer-events:none] [user-select:none]"
        aria-hidden="true"
      >
        {"NEXUS"}
      </div>
      <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:14px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em] [text-transform:uppercase]">
          {t("HLA · Өндөр түвшний архитектур")}
        </span>
        <h1 className="lp-h1 [margin:0] [font-size:54px] [font-weight:800] [letter-spacing:-0.045em] [line-height:1.05]">
          {t("Хүсэлт бүр")}
          <br />
          <span className="[color:var(--site-accent)]">{t("нэг замаар.")}</span>
        </h1>
        <p className="[margin:0] [max-width:640px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
          <code className="[font-family:var(--font-landing-mono)] [font-size:15px] [color:var(--site-accent)]">
            {t("cmd/api · нэг процесс")}
          </code>
          {t(
            " — клиентээс PostgreSQL хүртэл. Урсгалууд цөмийг уншина, цөм урсгалыг мэдэхгүй. Давхарга дээр дарж бүрэлдэхүүнийг нь харна уу.",
          )}
        </p>
      </div>
    </section>
  );
}
