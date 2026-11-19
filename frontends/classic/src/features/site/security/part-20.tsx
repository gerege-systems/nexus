"use client";

import { useT } from "../t";
// Part 20 of the Security design artboard (landing/Security.dc.html).
export default function Part20() {
  const t = useT();
  return (
    <section className="[padding:24px_20px_0]">
      <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
        <div className="lp-2 [background:#fff4e0] [border:1px_solid_#fbe3b8] [border-radius:28px] [padding:26px] [display:grid] [grid-template-columns:minmax(0,_1fr)_auto] [gap:18px] [align-items:center]">
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <b className="[font-size:22px] [font-weight:800]">{t("Эмзэг байдал олсон уу?")}</b>
            <span className="[font-size:14.5px] [color:#4a5272]">
              {t("Нийтийн issue-д биш, хувийн журмаар мэдээлнэ үү — SECURITY.md-д дэлгэрэнгүй.")}
            </span>
          </div>
          <a
            className="[height:50px] [padding:0_22px] [border-radius:9999px] [background:linear-gradient(160deg,_#ffffff_0%,_var(--site-tint)_100%)] [border:1px_solid_#dfe6f5] [color:#0f1a4a] [font-size:15px] [font-weight:700] [display:flex] [align-items:center] [font-family:var(--font-landing-mono)]"
            href="mailto:security@gerege.mn"
          >
            {"security@gerege.mn"}
          </a>
        </div>
      </div>
    </section>
  );
}
