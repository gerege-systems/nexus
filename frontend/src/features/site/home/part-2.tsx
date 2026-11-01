"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 2 of the Home design artboard (landing/Home.dc.html).
export default function Part2() {
  const t = useT();
  return (
    <div className="[display:flex] [flex-direction:column] [align-items:center] [gap:18px] [text-align:center] [padding-top:20px]">
      <span className="[display:inline-flex] [align-items:center] [gap:8px] [padding:7px_14px_7px_8px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:700] [color:#2b3664]">
        <span className="[padding:2px_8px] [border-radius:9999px] [background:#e8f0fd] [color:#1869eb] [font-size:11px]">{"NEXUS"}</span>
        {t("Gerege Eco System-ийн суурь платформ")}
      </span>
      <h1 className="lp-h1 [margin:0] [font-size:64px] [font-weight:800] [letter-spacing:-0.05em] [line-height:1.03]">
        {t("Байгууллагын бүх систем")}
        <br />
        <span className="[color:#1869eb]">{t("нэг найдвартай цөм дээр.")}</span>
      </h1>
      <p className="[margin:0] [max-width:720px] [font-size:18px] [color:#4a5272] [line-height:1.6]">
        {t(
          "Танилт, эрх, апп, гарын үсэг, тайлан, AI, хяналт — нэг платформд. Хүн нэг удаа e-ID Mongolia-аар нэвтэрч, байгууллага бүр өөрийн хананы цаана ажиллана.",
        )}
      </p>
      <div className="[display:flex] [justify-content:center]">
        <div className="[display:flex] [gap:10px] [flex-wrap:wrap]">
          <Link
            className="[height:52px] [padding:0_24px] [border-radius:9999px] [background:linear-gradient(180deg,_#4a8af0,_#1869eb)] [color:#ffffff] [font-size:15px] [font-weight:700] [display:flex] [align-items:center] [box-shadow:0_10px_24px_rgba(24,105,235,0.3)]"
            href="/login"
          >
            {t("Платформд зочлох")}
          </Link>
          <Link
            className="[height:52px] [padding:0_22px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:15px] [font-weight:700] [display:flex] [align-items:center]"
            href="/developers"
          >
            {t("Хөгжүүлэгчдэд")}
          </Link>
        </div>
      </div>
      <div className="[display:flex] [gap:8px] [flex-wrap:wrap] [justify-content:center]">
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:7px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:600] [color:#2b3664]">
          <span className="[color:#0b7a6b]">{"✓"}</span>
          {"e-ID Mongolia"}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:7px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:600] [color:#2b3664]">
          <span className="[color:#0b7a6b]">{"✓"}</span>
          {"OIDC provider"}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:7px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:600] [color:#2b3664]">
          <span className="[color:#0b7a6b]">{"✓"}</span>
          {t("RLS тусгаарлалт")}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:7px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:600] [color:#2b3664]">
          <span className="[color:#0b7a6b]">{"✓"}</span>
          {t("5 AI провайдер")}
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:7px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:600] [color:#2b3664]">
          <span className="[color:#0b7a6b]">{"✓"}</span>
          {t("4 native платформ")}
        </span>
      </div>
    </div>
  );
}
