"use client";

import { useT } from "../t";
// Part 3 of the Console design artboard (landing/Console.dc.html).
export default function Part3() {
  const t = useT();
  return (
    <div className="[display:flex] [align-items:center] [gap:10px] [padding:10px_14px] [background:#f5f7fc] [border-bottom:1px_solid_#eceff7]">
      <span className="[display:flex] [gap:5px]">
        <span className="[width:9px] [height:9px] [border-radius:50%] [background:#ef4444]" />
        <span className="[width:9px] [height:9px] [border-radius:50%] [background:#f59e0b]" />
        <span className="[width:9px] [height:9px] [border-radius:50%] [background:#22c55e]" />
      </span>
      <span className="[flex:1] [display:flex] [align-items:center] [gap:6px] [padding:5px_10px] [border-radius:8px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272]">
        <span className="[color:#0b7a6b] [display:flex]">
          <svg
            aria-hidden="true"
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        </span>
        {"admin.nexus.gerege.net"}
      </span>
      <span className="[padding:3px_8px] [border-radius:7px] [background:#fff4e0] [color:#9a5a00] [font-family:var(--font-landing-mono)] [font-size:10.5px] [font-weight:700]">
        {t("cp_session · 8 цаг")}
      </span>
    </div>
  );
}
