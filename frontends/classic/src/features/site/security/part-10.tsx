"use client";

import { useT } from "../t";
// Part 10 of the Security design artboard (landing/Security.dc.html).
export default function Part10() {
  const t = useT();
  return (
    <>
      <div className="[display:flex] [align-items:center] [gap:14px]">
        <span className="[width:46px] [height:46px] [flex:none] [border-radius:14px] [background:#fdf0ed] [border:1px_solid_#f7d3cb] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          </svg>
        </span>
        <div className="[display:flex] [flex-direction:column] [gap:4px]">
          <span className="[font-size:13px] [font-weight:700] [color:#b23a26]">{t("Хэрэв app-д WHERE мартагдвал?")}</span>
          <b className="[font-size:22px] [font-weight:800]">{t("Нэг л query, хоёр өөр үр дүн")}</b>
        </div>
      </div>
      <pre
        className="[margin:0] [padding:12px_14px] [border-radius:12px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-family:var(--font-landing-mono)] [font-size:13px] [white-space:pre-wrap]"
        style={{ borderLeft: "4px solid #f59e0b" }}
      >
        <span className="[color:var(--site-accent)] [font-weight:700]">{"SELECT"}</span>
        {" … "}
        <span className="[color:var(--site-accent)] [font-weight:700]">{"FROM"}</span>
        {" invoices "}
        <span className="[color:#9a5a00] [font-style:italic]">{t("-- WHERE байхгүй")}</span>
      </pre>
    </>
  );
}
