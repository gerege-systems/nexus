"use client";

import { useT } from "../t";
// The AI assistants' MCP host (mcp.nexus.gerege.net, features/received/mcp-landing),
// in the Subsystems cards' own shape (Part 16's).
export default function Part21() {
  const t = useT();
  return (
    <>
      <a
        className="lp-card [grid-column:1/-1] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px] [color:#0f1a4a] [box-shadow:0_1px_2px_rgba(15,26,74,0.04)]"
        href="https://mcp.nexus.gerege.net/"
      >
        <span
          className="[position:absolute] [right:-50px] [top:-50px] [width:150px] [height:150px] [border-radius:50%] [background:#f1ecfd] [opacity:0.8]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [align-items:center] [gap:14px]">
          <span className="[width:48px] [height:48px] [--keep:1] [flex:none] [border-radius:15px] [background:color-mix(in_srgb,_#6d3fd6_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_#6d3fd6_22%,_#ffffff)] [color:#6d3fd6] [display:flex] [align-items:center] [justify-content:center] [box-shadow:none]">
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
              <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" />
            </svg>
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:4px] [min-width:0]">
            <b className="[font-size:18px] [font-weight:800] [letter-spacing:-0.01em]">{t("AI туслах (MCP)")}</b>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [font-family:var(--font-landing-mono)] [font-size:11.5px] [font-weight:600] [color:#6d3fd6] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
              <span className="[width:6px] [height:6px] [flex:none] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {"mcp.nexus.gerege.net"}
            </span>
          </span>
        </div>
        <span className="[position:relative] [font-size:13.5px] [color:#4a5272] [line-height:1.6]">
          {t(
            "Claude, ChatGPT, Gemini-д «Nexus руу явуул» гэхэд хариулт нь хүний «AI-аас ирсэн» хэсэгт ирж, хонх дуугарна. Nexus-ийн өөрийн нэвтрэлт, зөвхөн хүний өөрийн хэсэгт бичих эрх.",
          )}
        </span>
        <div className="[position:relative] [margin-top:auto] [padding-top:14px] [border-top:1px_dashed_#e3e9f6] [display:flex] [justify-content:space-between] [align-items:flex-end] [gap:10px]">
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#f1ecfd] [color:#6d3fd6] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"MCP"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#f1ecfd] [color:#6d3fd6] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"OAuth 2.1"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:#f1ecfd] [color:#6d3fd6] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"Claude · ChatGPT · Gemini"}
            </span>
          </div>
          <span
            className="[width:32px] [height:32px] [flex:none] [border-radius:50%] [background:#f1ecfd] [color:#6d3fd6] [display:flex] [align-items:center] [justify-content:center] [font-size:13px] [font-weight:800]"
            aria-hidden="true"
          >
            {"↗"}
          </span>
        </div>
      </a>
    </>
  );
}
