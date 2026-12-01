"use client";

import { useT } from "../t";
// Part 9 of the Security design artboard (landing/Security.dc.html).
export default function Part9() {
  const t = useT();
  return (
    <>
      <div className="[display:flex] [flex-direction:column] [gap:14px]">
        <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
          {t("ӨГӨГДЛИЙН ТУСГААРЛАЛТ")}
        </span>
        <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
          {t("Мартагдсан WHERE ч")}
          <br />
          <span className="[color:var(--site-accent)]">{t("өөр байгууллагын мөр буцаахгүй")}</span>
        </h2>
        <p className="[margin:0] [max-width:680px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
          {t("Хоёр давхар хана. Ирээдүйд өөр хүний бичсэн app-д шүүлт дутвал — бусдын өгөгдөл биш, хоосон хариу буцна.")}
        </p>
      </div>
      <div className="[display:flex] [align-items:center] [gap:0] [padding:14px_18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#e6eaf5] [overflow-x:auto]">
        <span className="[flex:none] [display:inline-flex] [align-items:center] [gap:8px] [padding:8px_12px] [border-radius:12px] [background:#eceff7] [border:1px_solid_color-mix(in_srgb,_#2b3664_20%,_#ffffff)] [font-size:13px] [font-weight:800] [color:#2b3664]">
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
            <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
          </svg>
          {"App"}
        </span>
        <span
          className="[flex:1] [min-width:24px] [height:2px] [background:linear-gradient(90deg,_color-mix(in_srgb,_var(--site-accent)_30%,_#ffffff),_var(--site-accent))]"
          aria-hidden="true"
        />
        <span className="[flex:none] [display:inline-flex] [align-items:center] [gap:8px] [padding:8px_12px] [border-radius:12px] [background:var(--site-tint)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_20%,_#ffffff)] [font-size:13px] [font-weight:800] [color:var(--site-accent)]">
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
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          {t("tenant_id шүүлт")}
        </span>
        <span
          className="[flex:1] [min-width:24px] [height:2px] [background:linear-gradient(90deg,_color-mix(in_srgb,_#0b7a6b_30%,_#ffffff),_#0b7a6b)]"
          aria-hidden="true"
        />
        <span className="[flex:none] [display:inline-flex] [align-items:center] [gap:8px] [padding:8px_12px] [border-radius:12px] [background:#eaf8f4] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_20%,_#ffffff)] [font-size:13px] [font-weight:800] [color:#0b7a6b]">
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
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          {"RLS · dbguard"}
        </span>
        <span
          className="[flex:1] [min-width:24px] [height:2px] [background:linear-gradient(90deg,_color-mix(in_srgb,_#5b3fc4_30%,_#ffffff),_#5b3fc4)]"
          aria-hidden="true"
        />
        <span className="[flex:none] [display:inline-flex] [align-items:center] [gap:8px] [padding:8px_12px] [border-radius:12px] [background:#f4f0fe] [border:1px_solid_color-mix(in_srgb,_#5b3fc4_20%,_#ffffff)] [font-size:13px] [font-weight:800] [color:#5b3fc4]">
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
            <path d="M4 5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
          </svg>
          {"PostgreSQL"}
        </span>
      </div>
      <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [gap:14px]">
        <div
          className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_var(--site-tint)_0%,_#ffffff_60%)] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px]"
          style={{ borderTop: "4px solid var(--site-accent)" }}
        >
          <span
            className="[position:absolute] [right:16px] [top:4px] [font-size:76px] [font-weight:800] [letter-spacing:-0.05em] [color:color-mix(in_srgb,_var(--site-accent)_8%,_transparent)] [line-height:1]"
            aria-hidden="true"
          >
            {"01"}
          </span>
          <div className="[display:flex] [gap:12px] [align-items:center]">
            <span className="[width:46px] [height:46px] [flex:none] [border-radius:14px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
              <svg
                aria-hidden="true"
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 6h16M7 12h10M10 18h4" />
              </svg>
            </span>
            <div className="[display:flex] [flex-direction:column] [gap:2px]">
              <span className="[font-size:11px] [font-weight:800] [letter-spacing:0.08em] [color:var(--site-accent)]">{t("1-Р ХАНА")}</span>
              <b className="[font-size:17px] [font-weight:800]">{t("Query бүрийн шүүлт")}</b>
              <span className="[font-size:12.5px] [color:#4a5272]">{t("Аппын код дотор · үндсэн хяналт")}</span>
            </div>
          </div>
          <pre
            className="[margin:0] [padding:14px_16px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-family:var(--font-landing-mono)] [font-size:12.5px] [line-height:1.7] [white-space:pre-wrap]"
            style={{ borderLeft: "4px solid var(--site-accent)" }}
          >
            <span className="[color:var(--site-accent)] [font-weight:700]">{"SELECT"}</span>
            {" … "}
            <span className="[color:var(--site-accent)] [font-weight:700]">{"FROM"}</span>
            {" invoices "}
            <span className="[color:var(--site-accent)] [font-weight:700]">{"WHERE"}</span>{" "}
            <span className="[color:#7c5ce6]">{"tenant_id"}</span>
            {" = "}
            <span className="[color:#9a5a00] [font-weight:700]">{"$1"}</span>
          </pre>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.55]">{t("Query бүр байгууллагын түлхүүрийг авч явна.")}</span>
          <div className="[margin-top:auto] [display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:4px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [font-size:11.5px] [font-weight:700] [color:var(--site-accent)]">
              {t("Аппын код")}
            </span>
            <span className="[padding:4px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [font-size:11.5px] [font-weight:700] [color:var(--site-accent)]">
              {t("Үндсэн хяналт")}
            </span>
          </div>
        </div>
        <div
          className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#eaf8f4_0%,_#ffffff_60%)] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:14px]"
          style={{ borderTop: "4px solid #0b7a6b" }}
        >
          <span
            className="[position:absolute] [right:16px] [top:4px] [font-size:76px] [font-weight:800] [letter-spacing:-0.05em] [color:color-mix(in_srgb,_#0b7a6b_8%,_transparent)] [line-height:1]"
            aria-hidden="true"
          >
            {"02"}
          </span>
          <div className="[display:flex] [gap:12px] [align-items:center]">
            <span className="[width:46px] [height:46px] [flex:none] [border-radius:14px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
              <svg
                aria-hidden="true"
                width="21"
                height="21"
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
            <div className="[display:flex] [flex-direction:column] [gap:2px]">
              <span className="[font-size:11px] [font-weight:800] [letter-spacing:0.08em] [color:#0b7a6b]">{t("2-Р ХАНА")}</span>
              <b className="[font-size:17px] [font-weight:800]">{t("Өгөгдлийн сангийн RLS — dbguard")}</b>
              <span className="[font-size:12.5px] [color:#4a5272]">{t("PostgreSQL дотор · код мартсан ч ажиллана")}</span>
            </div>
          </div>
          <pre
            className="[margin:0] [padding:14px_16px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-family:var(--font-landing-mono)] [font-size:12.5px] [line-height:1.7] [white-space:pre-wrap]"
            style={{ borderLeft: "4px solid #0b7a6b" }}
          >
            <span className="[color:var(--site-accent)] [font-weight:700]">{"SET"}</span>{" "}
            <span className="[color:var(--site-accent)] [font-weight:700]">{"ROLE"}</span>{" "}
            <span className="[color:#7c5ce6]">{"gerege_nexus_tenant"}</span>
            {";\n"}
            <span className="[color:var(--site-accent)] [font-weight:700]">{"SET"}</span>{" "}
            <span className="[color:#7c5ce6]">{"app.current_tenant"}</span>
            {" = "}
            <span className="[color:#9a5a00] [font-weight:700]">{"<id>"}</span>
          </pre>
          <span className="[font-size:13.5px] [color:#2b3664] [line-height:1.55]">
            {t("Холболт гарах мөчид хэн, аль байгууллага гэдгийг Postgres өөрөө мэднэ — бодлого нь шүүлтийг дахин хийнэ.")}
          </span>
          <div className="[margin-top:auto] [display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:4px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [font-size:11.5px] [font-weight:700] [color:#0b7a6b]">
              {"PostgreSQL"}
            </span>
            <span className="[padding:4px_10px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_color-mix(in_srgb,_#0b7a6b_22%,_#ffffff)] [font-size:11.5px] [font-weight:700] [color:#0b7a6b]">
              {t("RLS бодлого")}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
