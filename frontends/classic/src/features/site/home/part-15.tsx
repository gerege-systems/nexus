"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 15 of the Home design artboard (landing/Home.dc.html).
export default function Part15() {
  const t = useT();
  return (
    <>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [display:flex] [flex-direction:column] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/architecture"
      >
        <div className="[position:relative] [height:112px] [background:linear-gradient(135deg,_#eceff7_0%,_#ffffff_100%)] [border-bottom:1px_solid_#eceff7] [overflow:hidden]">
          <span
            className="[position:absolute] [right:-30px] [top:-30px] [width:150px] [height:150px] [border-radius:50%] [border:1px_solid_#2b366422] [box-shadow:0_0_0_22px_#2b36640a,_0_0_0_44px_#2b366406]"
            aria-hidden="true"
          />
          <span
            className="[position:absolute] [right:18px] [bottom:-18px] [font-size:96px] [font-weight:800] [letter-spacing:-0.06em] [color:#2b366414] [line-height:1]"
            aria-hidden="true"
          >
            {"05"}
          </span>
          <span className="[position:absolute] [left:20px] [top:22px] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#2b3664_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#2b3664_22%,_#ffffff)] [color:#2b3664] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5" />
            </svg>
          </span>
        </div>
        <div className="[flex:1] [padding:18px_20px_20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[font-size:11px] [font-weight:800] [letter-spacing:0.08em] [color:#2b3664]">{"HLA · 3D"}</span>
          <b className="[font-size:18px] [font-weight:800] [line-height:1.3] [letter-spacing:-0.01em]">{t("Хүсэлт бүр нэг замаар")}</b>
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {"7 middleware"}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("3 урсгал")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {"3 schema"}
            </span>
          </div>
          <span className="[margin-top:auto] [padding-top:12px] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:#2b3664]">
            {t("Дэлгэрэнгүй")}
            <span
              className="[width:32px] [height:32px] [border-radius:50%] [background:#eceff7] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"→"}
            </span>
          </span>
        </div>
      </Link>
      <Link
        className="lp-card [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [display:flex] [flex-direction:column] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="/developers"
      >
        <div className="[position:relative] [height:112px] [background:linear-gradient(135deg,_#eaf8f4_0%,_#ffffff_100%)] [border-bottom:1px_solid_#eceff7] [overflow:hidden]">
          <span
            className="[position:absolute] [right:-30px] [top:-30px] [width:150px] [height:150px] [border-radius:50%] [border:1px_solid_#0b7a6b22] [box-shadow:0_0_0_22px_#0b7a6b0a,_0_0_0_44px_#0b7a6b06]"
            aria-hidden="true"
          />
          <span
            className="[position:absolute] [right:18px] [bottom:-18px] [font-size:96px] [font-weight:800] [letter-spacing:-0.06em] [color:#0b7a6b14] [line-height:1]"
            aria-hidden="true"
          >
            {"06"}
          </span>
          <span className="[position:absolute] [left:20px] [top:22px] [width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_#0b7a6b_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8 8l-5 4 5 4M16 8l5 4-5 4" />
            </svg>
          </span>
        </div>
        <div className="[flex:1] [padding:18px_20px_20px] [display:flex] [flex-direction:column] [gap:10px]">
          <span className="[font-size:11px] [font-weight:800] [letter-spacing:0.08em] [color:#0b7a6b]">{t("ХӨГЖҮҮЛЭГЧИДЭД")}</span>
          <b className="[font-size:18px] [font-weight:800] [line-height:1.3] [letter-spacing:-0.01em]">
            {t("App-аа бич — бусдыг нь платформ хийнэ")}
          </b>
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("3 мөр")}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {"pkg/nexus"}
            </span>
            <span className="[padding:4px_9px] [border-radius:8px] [background:#f5f7fc] [border:1px_solid_#eceff7] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#2b3664]">
              {t("250 зам")}
            </span>
          </div>
          <span className="[margin-top:auto] [padding-top:12px] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:#0b7a6b]">
            {t("Дэлгэрэнгүй")}
            <span
              className="[width:32px] [height:32px] [border-radius:50%] [background:#eaf8f4] [display:flex] [align-items:center] [justify-content:center]"
              aria-hidden="true"
            >
              {"→"}
            </span>
          </span>
        </div>
      </Link>
    </>
  );
}
