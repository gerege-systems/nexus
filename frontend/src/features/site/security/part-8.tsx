"use client";

import { useT } from "../t";
// Part 8 of the Security design artboard (landing/Security.dc.html).
export default function Part8() {
  const t = useT();
  return (
    <div className="[position:relative] [display:grid] [grid-template-columns:auto_minmax(0,_1fr)_auto] [gap:16px] [align-items:center] [padding:14px_18px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#dfe6f5] [color:#0f1a4a]">
      <span className="[width:38px] [height:38px] [border-radius:12px] [background:#ecfbf4] [border:1px_solid_#0f9e8a22] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center]">
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
        </svg>
      </span>
      <span className="[font-size:14.5px] [font-weight:700]">
        {t("Хяналт бүр нь баримт бичигт биш, тестээр баталгаажсан кодод оршдог.")}
      </span>
      <span className="[display:flex] [gap:6px] [flex-wrap:wrap]">
        <code className="[padding:4px_9px] [border-radius:8px] [background:var(--site-tint)] [font-family:var(--font-landing-mono)] [font-size:11.5px] [color:var(--site-accent)]">
          {"govulncheck"}
        </code>
        <code className="[padding:4px_9px] [border-radius:8px] [background:var(--site-tint)] [font-family:var(--font-landing-mono)] [font-size:11.5px] [color:var(--site-accent)]">
          {"gosec"}
        </code>
        <code className="[padding:4px_9px] [border-radius:8px] [background:var(--site-tint)] [font-family:var(--font-landing-mono)] [font-size:11.5px] [color:var(--site-accent)]">
          {"golangci-lint"}
        </code>
      </span>
    </div>
  );
}
