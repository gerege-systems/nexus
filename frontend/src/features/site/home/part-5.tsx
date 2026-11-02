"use client";

import { useT } from "../t";
// Part 5 of the Home design artboard (landing/Home.dc.html).
export default function Part5() {
  const t = useT();
  return (
    <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1.25fr)_minmax(0,_1fr)] [gap:14px] [align-items:stretch]">
      <div className="[border-radius:20px] [padding:18px] [background:linear-gradient(160deg,_var(--site-tint),_#dfe8fd)] [border:1px_solid_#cfe1fb] [display:flex] [flex-direction:column] [gap:12px]">
        <div className="[display:flex] [flex-direction:column] [gap:4px]">
          <b className="[font-family:var(--font-landing-mono)] [font-size:13.5px] [color:var(--site-accent)]">
            {t("internal/platform — дундын цөм")}
          </b>
          <span className="[font-size:12.5px] [color:#2b3664]">{t("Урсгалууд цөмийг уншина, цөм урсгалыг мэдэхгүй.")}</span>
        </div>
        <div className="[display:flex] [flex-wrap:wrap] [gap:6px]">
          <span
            className="[flex:1_1_18%] [display:flex] [align-items:center] [justify-content:center] [gap:7px] [padding:11px_6px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#d3def7] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:var(--site-accent)]"
            style={{ borderLeft: "3px solid var(--site-accent)" }}
          >
            <span className="[width:7px] [height:7px] [border-radius:50%] [background:var(--site-accent)]" />
            {"dbguard"}
          </span>
          <span
            className="[flex:1_1_18%] [display:flex] [align-items:center] [justify-content:center] [gap:7px] [padding:11px_6px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#d3def7] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#7c5ce6]"
            style={{ borderLeft: "3px solid #7c5ce6" }}
          >
            <span className="[width:7px] [height:7px] [border-radius:50%] [background:#7c5ce6]" />
            {"eidflow"}
          </span>
          <span
            className="[flex:1_1_18%] [display:flex] [align-items:center] [justify-content:center] [gap:7px] [padding:11px_6px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#d3def7] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0e7490]"
            style={{ borderLeft: "3px solid #0e7490" }}
          >
            <span className="[width:7px] [height:7px] [border-radius:50%] [background:#0e7490]" />
            {"flags"}
          </span>
          <span
            className="[flex:1_1_18%] [display:flex] [align-items:center] [justify-content:center] [gap:7px] [padding:11px_6px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#d3def7] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#0f9e8a]"
            style={{ borderLeft: "3px solid #0f9e8a" }}
          >
            <span className="[width:7px] [height:7px] [border-radius:50%] [background:#0f9e8a]" />
            {"security"}
          </span>
          <span
            className="[flex:1_1_18%] [display:flex] [align-items:center] [justify-content:center] [gap:7px] [padding:11px_6px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#d3def7] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#e58a00]"
            style={{ borderLeft: "3px solid #e58a00" }}
          >
            <span className="[width:7px] [height:7px] [border-radius:50%] [background:#e58a00]" />
            {"telemetry"}
          </span>
          <span
            className="[flex:1_1_18%] [display:flex] [align-items:center] [justify-content:center] [gap:7px] [padding:11px_6px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#d3def7] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#be185d]"
            style={{ borderLeft: "3px solid #be185d" }}
          >
            <span className="[width:7px] [height:7px] [border-radius:50%] [background:#be185d]" />
            {"resilience"}
          </span>
          <span
            className="[flex:1_1_18%] [display:flex] [align-items:center] [justify-content:center] [gap:7px] [padding:11px_6px] [border-radius:12px] [background:#ffffff] [border:1px_solid_#d3def7] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#d4442f]"
            style={{ borderLeft: "3px solid #d4442f" }}
          >
            <span className="[width:7px] [height:7px] [border-radius:50%] [background:#d4442f]" />
            {"settings"}
          </span>
        </div>
      </div>
      <div className="[border-radius:20px] [padding:18px] [background:linear-gradient(160deg,_#eefaf4,_#e0f3ea)] [border:1px_solid_#cdede5] [display:flex] [flex-direction:column] [gap:12px]">
        <div className="[display:flex] [justify-content:space-between] [align-items:center] [gap:8px]">
          <span className="[display:flex] [align-items:center] [gap:8px] [color:#0b7a6b]">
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
              <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
            </svg>
            <b className="[font-size:15px]">{"PostgreSQL"}</b>
          </span>
          <span className="[font-size:11.5px] [font-weight:700] [color:#0b7a6b]">{"RLS"}</span>
        </div>
        <span className="[font-size:12.5px] [color:#2b3664]">{t("Гурван schema · RLS бодлого · dbguard")}</span>
        <div className="lp-schemas [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:6px]">
          <div className="[background:#ffffff] [border:1px_solid_#cdede5] [border-radius:12px] [padding:10px] [display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-family:var(--font-landing-mono)] [font-size:12px]">{"workspace"}</b>
            <span className="[font-size:12px] [color:#0b7a6b] [font-weight:700]">{t("33 хүснэгт")}</span>
          </div>
          <div className="[background:#ffffff] [border:1px_solid_#cdede5] [border-radius:12px] [padding:10px] [display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-family:var(--font-landing-mono)] [font-size:12px]">{"registry"}</b>
            <span className="[font-size:12px] [color:#0b7a6b] [font-weight:700]">{t("24 хүснэгт")}</span>
          </div>
          <div className="[background:#ffffff] [border:1px_solid_#cdede5] [border-radius:12px] [padding:10px] [display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-family:var(--font-landing-mono)] [font-size:12px]">{"operator"}</b>
            <span className="[font-size:12px] [color:#0b7a6b] [font-weight:700]">{t("8 хүснэгт")}</span>
          </div>
        </div>
        <div className="[margin-top:auto] [display:flex] [align-items:center] [gap:8px] [padding:9px_12px] [border-radius:12px] [background:#ffffff] [border:1px_dashed_#cdede5] [font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#2b3664]">
          <span className="[color:#0b7a6b] [display:flex]">
            <svg
              aria-hidden="true"
              width="13"
              height="13"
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
          {"pg_dump · age · off-site"}
        </div>
      </div>
    </div>
  );
}
