"use client";

import type { Vals } from "./vals";
import { useT } from "../t";

// Part 10 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part10({ v }: { v: Vals }) {
  const t = useT();
  return (
    <>
      <button
        className="[position:absolute] [right:16px] [top:16px] [width:44px] [height:44px] [border:1px_solid_#e6eaf5] [border-radius:14px] [background:#ffffff] [color:#0f1a4a] [display:flex] [align-items:center] [justify-content:center] [cursor:pointer] [box-shadow:0_8px_20px_-10px_rgba(15,26,74,0.35)]"
        type="button"
        onClick={v.toggleFs}
        aria-label={v.fsLabel}
        title={v.fsLabel}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={v.fsIcon} />
        </svg>
      </button>
      {v.fs ? (
        <>
          <span className="[position:absolute] [left:20px] [top:22px] [padding:6px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:800] [letter-spacing:0.08em] [color:var(--site-accent)]">
            {t("NEXUS-ИЙГ ТОЙРСОН ҮЙЛЧИЛГЭЭ")}
          </span>
        </>
      ) : null}
    </>
  );
}
