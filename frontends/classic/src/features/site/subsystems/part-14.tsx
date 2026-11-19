"use client";

import { useT } from "../t";
// Part 14 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part14() {
  const t = useT();
  return (
    <div className="[padding:12px_18px] [background:#f6f8fc] [border-top:1px_solid_#eceff7] [display:flex] [align-items:center] [gap:8px] [font-size:12px] [color:#4a5272]">
      <span className="[color:var(--site-accent)] [display:flex]">
        <svg
          aria-hidden="true"
          width="14"
          height="14"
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
      {t("Хэсэг бүр өөрийн хаягтай, өөрийн хамгаалалттай")}
    </div>
  );
}
