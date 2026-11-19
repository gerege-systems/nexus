"use client";

import { useT } from "../t";
// Part 13 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part13() {
  const t = useT();
  return (
    <>
      <div className="[padding:14px_18px] [background:linear-gradient(90deg,_var(--site-tint),_#f6f8fc)] [border-bottom:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center]">
        <b className="[display:flex] [align-items:center] [gap:8px] [font-size:12px] [letter-spacing:0.1em] [color:var(--site-accent)]">
          <svg
            aria-hidden="true"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />
          </svg>
          {t("ХАЯГУУД")}
        </b>
        <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">{t("7 хост")}</span>
      </div>
      <a
        className="lp-flink [display:grid] [grid-template-columns:34px_minmax(0,_1fr)_auto_auto] [gap:12px] [align-items:center] [padding:9px_18px] [border-bottom:1px_solid_#f1f4fa] [color:#0f1a4a]"
        href="https://nexus.gerege.net/"
      >
        <span
          className="[width:34px] [height:34px] [border-radius:11px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 12V5M12 12l-6 3.5M12 12l6 3.5" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
          <b className="[font-size:13.5px] [font-weight:700]">{"Gerege Nexus"}</b>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
            {"nexus.gerege.net"}
          </span>
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:5px] [padding:3px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:10.5px] [font-weight:800]">
          <span className="nx-led [width:6px] [height:6px] [border-radius:50%] [background:#22c55e]" />
          {"HTTPS"}
        </span>
        <span
          className="[width:28px] [height:28px] [border-radius:50%] [background:#f5f7fc] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
          aria-hidden="true"
        >
          {"↗"}
        </span>
      </a>
      <a
        className="lp-flink [display:grid] [grid-template-columns:34px_minmax(0,_1fr)_auto_auto] [gap:12px] [align-items:center] [padding:9px_18px] [border-bottom:1px_solid_#f1f4fa] [color:#0f1a4a]"
        href="https://developer.nexus.gerege.net/"
      >
        <span
          className="[width:34px] [height:34px] [border-radius:11px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
          <b className="[font-size:13.5px] [font-weight:700]">{t("Developer портал")}</b>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
            {"developer.nexus.gerege.net"}
          </span>
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:5px] [padding:3px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:10.5px] [font-weight:800]">
          <span className="nx-led [width:6px] [height:6px] [border-radius:50%] [background:#22c55e]" />
          {"HTTPS"}
        </span>
        <span
          className="[width:28px] [height:28px] [border-radius:50%] [background:#f5f7fc] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
          aria-hidden="true"
        >
          {"↗"}
        </span>
      </a>
      <a
        className="lp-flink [display:grid] [grid-template-columns:34px_minmax(0,_1fr)_auto_auto] [gap:12px] [align-items:center] [padding:9px_18px] [border-bottom:1px_solid_#f1f4fa] [color:#0f1a4a]"
        href="https://admin.nexus.gerege.net/"
      >
        <span
          className="[width:34px] [height:34px] [border-radius:11px] [background:color-mix(in_srgb,_#e58a00_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#e58a00_22%,_#ffffff)] [color:#e58a00] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 4h18v12H3zM8 20h8M12 16v4" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
          <b className="[font-size:13.5px] [font-weight:700]">{t("Операторын консол")}</b>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
            {"admin.nexus.gerege.net"}
          </span>
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:5px] [padding:3px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:10.5px] [font-weight:800]">
          <span className="nx-led [width:6px] [height:6px] [border-radius:50%] [background:#22c55e]" />
          {"HTTPS"}
        </span>
        <span
          className="[width:28px] [height:28px] [border-radius:50%] [background:#f5f7fc] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
          aria-hidden="true"
        >
          {"↗"}
        </span>
      </a>
      <a
        className="lp-flink [display:grid] [grid-template-columns:34px_minmax(0,_1fr)_auto_auto] [gap:12px] [align-items:center] [padding:9px_18px] [border-bottom:1px_solid_#f1f4fa] [color:#0f1a4a]"
        href="https://reports.nexus.gerege.net/"
      >
        <span
          className="[width:34px] [height:34px] [border-radius:11px] [background:color-mix(in_srgb,_#7c5ce6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#7c5ce6_22%,_#ffffff)] [color:#7c5ce6] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
          <b className="[font-size:13.5px] [font-weight:700]">{t("Дата агуулах")}</b>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
            {"reports.nexus.gerege.net"}
          </span>
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:5px] [padding:3px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:10.5px] [font-weight:800]">
          <span className="nx-led [width:6px] [height:6px] [border-radius:50%] [background:#22c55e]" />
          {"HTTPS"}
        </span>
        <span
          className="[width:28px] [height:28px] [border-radius:50%] [background:#f5f7fc] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
          aria-hidden="true"
        >
          {"↗"}
        </span>
      </a>
      <a
        className="lp-flink [display:grid] [grid-template-columns:34px_minmax(0,_1fr)_auto_auto] [gap:12px] [align-items:center] [padding:9px_18px] [border-bottom:1px_solid_#f1f4fa] [color:#0f1a4a]"
        href="https://backups.nexus.gerege.net/"
      >
        <span
          className="[width:34px] [height:34px] [border-radius:11px] [background:color-mix(in_srgb,_#0f9e8a_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#0f9e8a_22%,_#ffffff)] [color:#0f9e8a] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
          <b className="[font-size:13.5px] [font-weight:700]">{t("Нөөцлөлт")}</b>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
            {"backups.nexus.gerege.net"}
          </span>
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:5px] [padding:3px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:10.5px] [font-weight:800]">
          <span className="nx-led [width:6px] [height:6px] [border-radius:50%] [background:#22c55e]" />
          {"HTTPS"}
        </span>
        <span
          className="[width:28px] [height:28px] [border-radius:50%] [background:#f5f7fc] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
          aria-hidden="true"
        >
          {"↗"}
        </span>
      </a>
      <a
        className="lp-flink [display:grid] [grid-template-columns:34px_minmax(0,_1fr)_auto_auto] [gap:12px] [align-items:center] [padding:9px_18px] [border-bottom:1px_solid_#f1f4fa] [color:#0f1a4a]"
        href="https://monitoring.nexus.gerege.net/"
      >
        <span
          className="[width:34px] [height:34px] [border-radius:11px] [background:color-mix(in_srgb,_#d4442f_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#d4442f_22%,_#ffffff)] [color:#d4442f] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 3v18h18M7 15l4-4 3 3 6-6" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
          <b className="[font-size:13.5px] [font-weight:700]">{t("Хяналт")}</b>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
            {"monitoring.nexus.gerege.net"}
          </span>
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:5px] [padding:3px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:10.5px] [font-weight:800]">
          <span className="nx-led [width:6px] [height:6px] [border-radius:50%] [background:#22c55e]" />
          {"HTTPS"}
        </span>
        <span
          className="[width:28px] [height:28px] [border-radius:50%] [background:#f5f7fc] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
          aria-hidden="true"
        >
          {"↗"}
        </span>
      </a>
      <a
        className="lp-flink [display:grid] [grid-template-columns:34px_minmax(0,_1fr)_auto_auto] [gap:12px] [align-items:center] [padding:9px_18px] [color:#0f1a4a]"
        href="https://docs.nexus.gerege.net/"
      >
        <span
          className="[width:34px] [height:34px] [border-radius:11px] [background:color-mix(in_srgb,_#334155_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#334155_22%,_#ffffff)] [color:#334155] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
          <b className="[font-size:13.5px] [font-weight:700]">{t("Баримт бичиг")}</b>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
            {"docs.nexus.gerege.net"}
          </span>
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:5px] [padding:3px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:10.5px] [font-weight:800]">
          <span className="nx-led [width:6px] [height:6px] [border-radius:50%] [background:#22c55e]" />
          {"HTTPS"}
        </span>
        <span
          className="[width:28px] [height:28px] [border-radius:50%] [background:#f5f7fc] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
          aria-hidden="true"
        >
          {"↗"}
        </span>
      </a>
      <a
        className="lp-flink [display:grid] [grid-template-columns:34px_minmax(0,_1fr)_auto_auto] [gap:12px] [align-items:center] [padding:9px_18px] [color:#0f1a4a]"
        href="https://mcp.nexus.gerege.net/"
      >
        <span
          className="[width:34px] [height:34px] [border-radius:11px] [background:color-mix(in_srgb,_#6d3fd6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#6d3fd6_22%,_#ffffff)] [color:#6d3fd6] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" />
          </svg>
        </span>
        <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
          <b className="[font-size:13.5px] [font-weight:700]">{t("AI туслах (MCP)")}</b>
          <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#4a5272] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
            {"mcp.nexus.gerege.net"}
          </span>
        </span>
        <span className="[display:inline-flex] [align-items:center] [gap:5px] [padding:3px_8px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:10.5px] [font-weight:800]">
          <span className="nx-led [width:6px] [height:6px] [border-radius:50%] [background:#22c55e]" />
          {"HTTPS"}
        </span>
        <span
          className="[width:28px] [height:28px] [border-radius:50%] [background:#f5f7fc] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
          aria-hidden="true"
        >
          {"↗"}
        </span>
      </a>
    </>
  );
}
