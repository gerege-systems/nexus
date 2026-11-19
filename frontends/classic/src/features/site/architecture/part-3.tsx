"use client";

import { Fragment } from "react";
import type { Vals } from "./vals";
import { useT } from "../t";

// Part 3 of the Architecture design artboard (landing/Architecture.dc.html).
export default function Part3({ v }: { v: Vals }) {
  const t = useT();
  return (
    <section
      className="hla-band [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:28px] [padding:22px] [display:flex] [flex-direction:column] [gap:18px]"
      aria-live="polite"
    >
      <div className="[display:flex] [flex-direction:column] [gap:12px]">
        <div className="[display:flex] [align-items:center] [gap:12px]">
          <span
            className="[width:44px] [height:44px] [flex:none] [border-radius:14px] [font-family:var(--font-landing-mono)] [font-size:15px] [font-weight:600] [display:flex] [align-items:center] [justify-content:center]"
            style={{ background: `${v.sel.tint}`, color: `${v.sel.fg}` }}
          >
            {"L"}
            {v.sel.n}
          </span>
          <span className="[display:flex] [flex-direction:column] [gap:2px]">
            <b className="[font-size:19px] [font-weight:800]">{v.sel.name}</b>
            <span className="[font-size:12px] [color:#4a5272]">{v.sel.role}</span>
          </span>
        </div>
        <p className="[margin:0] [font-size:14px] [color:#4a5272] [line-height:1.55]">{v.sel.desc}</p>
        <div className="[display:flex] [gap:8px]">
          <button
            className="[flex:1] [height:40px] [border:1px_solid_#e6eaf5] [border-radius:12px] [background:#ffffff] [color:#0f1a4a] [font:inherit] [cursor:pointer]"
            type="button"
            onClick={v.prevLayer}
            style={{ fontSize: "13px", fontWeight: "700" }}
          >
            {t("↑ Дээд")}
          </button>
          <button
            className="[flex:1] [height:40px] [border:1px_solid_#e6eaf5] [border-radius:12px] [background:#ffffff] [color:#0f1a4a] [font:inherit] [cursor:pointer]"
            type="button"
            onClick={v.nextLayer}
            style={{ fontSize: "13px", fontWeight: "700" }}
          >
            {t("Доод ↓")}
          </button>
        </div>
      </div>
      <div className="[display:grid] [grid-template-columns:minmax(0,_1fr)] [gap:8px]">
        {v.sel.comps.map((c, i) => (
          <Fragment key={i}>
            <div className="[padding:12px] [border:1px_solid_#eceff7] [border-radius:14px] [display:flex] [gap:10px]">
              <span
                className="[width:32px] [height:32px] [flex:none] [border-radius:9px] [display:flex] [align-items:center] [justify-content:center]"
                style={{ background: `${v.sel.tint}`, color: `${v.sel.fg}` }}
              >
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
                  <path d={c.icon} />
                </svg>
              </span>
              <span className="[display:flex] [flex-direction:column] [gap:2px]">
                <b className="[font-size:13px]">{c.name}</b>
                <span className="[font-size:12px] [color:#4a5272] [line-height:1.45]">{c.desc}</span>
              </span>
            </div>
          </Fragment>
        ))}
      </div>
      <div className="[margin-top:auto] [display:flex] [flex-wrap:wrap] [gap:6px] [padding-top:14px] [border-top:1px_solid_#eceff7]">
        <span className="[width:100%] [font-size:11px] [font-weight:800] [letter-spacing:0.08em] [text-transform:uppercase] [color:#5f6989]">
          {t("Бүх давхаргыг дамнана")}
        </span>
        <span className="[align-self:flex-start] [font-size:12px] [font-weight:700] [padding:5px_10px] [border-radius:9999px] [background:#f4f0fe] [color:#5b3fc4]">
          {"RequestID → trace"}
        </span>
        <span className="[align-self:flex-start] [font-size:12px] [font-weight:700] [padding:5px_10px] [border-radius:9999px] [background:#fff4e0] [color:#9a5a00]">
          {"OTel · Prometheus · Loki"}
        </span>
        <span className="[align-self:flex-start] [font-size:12px] [font-weight:700] [padding:5px_10px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b]">
          {t("Тасалдалгүй шинэчлэл")}
        </span>
      </div>
    </section>
  );
}
