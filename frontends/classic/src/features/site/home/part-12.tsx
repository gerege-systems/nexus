"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 12 of the Home design artboard (landing/Home.dc.html).
export default function Part12() {
  const t = useT();
  return (
    <Link
      className="lp-card [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_color-mix(in_srgb,_#9a5a00_7%,_#ffffff)_0%,_#ffffff_50%)] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:24px_22px_20px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
      href="/console"
    >
      <span className="[position:absolute] [left:0] [right:0] [top:0] [height:4px] [background:#9a5a00]" aria-hidden="true" />
      <span
        className="[position:absolute] [right:-40px] [top:-40px] [width:140px] [height:140px] [border-radius:50%] [background:#fff4e0] [opacity:0.7]"
        aria-hidden="true"
      />
      <div className="[position:relative] [display:flex] [justify-content:space-between] [align-items:flex-start]">
        <span className="[width:52px] [height:52px] [border-radius:16px] [background:color-mix(in_srgb,_#9a5a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#9a5a00_22%,_#ffffff)] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
          </svg>
        </span>
        <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#9a5a00] [background:#fff4e0] [padding:3px_8px] [border-radius:6px]">
          {"admin.nexus"}
        </code>
      </div>
      <div className="[position:relative] [display:flex] [flex-direction:column] [gap:8px]">
        <b className="[font-size:21px] [font-weight:800] [letter-spacing:-0.02em]">{t("Операторт")}</b>
        <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55] [min-height:84px]">
          {t("Суулгацыг тусдаа, хоёр хүчин зүйлтэй консолоос удирдана. Консолын үйлдэл бүр бүртгэгдэнэ.")}
        </span>
      </div>
      <div className="[display:flex] [flex-direction:column] [gap:9px] [padding:14px] [border-radius:16px] [background:rgba(255,255,255,0.85)] [border:1px_solid_#eceff7]">
        <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
          <span
            className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#fff4e0] [color:#9a5a00] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            {"✓"}
          </span>
          {t("Байгууллагын мөчлөг")}
        </span>
        <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
          <span
            className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#fff4e0] [color:#9a5a00] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            {"✓"}
          </span>
          {t("Квот, flag, зарлал")}
        </span>
        <span className="[display:flex] [gap:10px] [font-size:13.5px] [color:#2b3664] [line-height:1.5]">
          <span
            className="[width:18px] [height:18px] [flex:none] [margin-top:1px] [border-radius:6px] [background:#fff4e0] [color:#9a5a00] [font-size:11px] [display:flex] [align-items:center] [justify-content:center]"
            aria-hidden="true"
          >
            {"✓"}
          </span>
          {t("Нөөц ба deploy")}
        </span>
      </div>
      <span className="[margin-top:auto] [display:flex] [justify-content:space-between] [align-items:center] [font-size:13.5px] [font-weight:800] [color:#9a5a00]">
        {t("Дэлгэрэнгүй")}
        <span
          className="[width:32px] [height:32px] [border-radius:50%] [background:#fff4e0] [display:flex] [align-items:center] [justify-content:center]"
          aria-hidden="true"
        >
          {"→"}
        </span>
      </span>
    </Link>
  );
}
