"use client";

import { Fragment } from "react";
import type { Vals } from "./vals";
import { useT } from "../t";

// Part 4 of the Architecture design artboard (landing/Architecture.dc.html).
export default function Part4({ v }: { v: Vals }) {
  const t = useT();
  return (
    <>
      <section className="[padding:72px_20px_0]">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:22px]">
          <div className="[display:flex] [flex-direction:column] [gap:10px]">
            <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em] [text-transform:uppercase]">
              {t("Хүсэлтийн зам")}
            </span>
            <h2 className="[margin:0] [font-size:38px] [font-weight:800] [letter-spacing:-0.035em]">
              {t("Нэг хүсэлт, ")}
              <span className="[color:var(--site-accent)]">{t("нэг зам.")}</span>
            </h2>
            <p className="[margin:0] [font-size:15px] [color:#4a5272]">
              {t("Алхам дээр дарахад 3D зураг дээр харгалзах давхарга тодорно.")}
            </p>
          </div>
          <div className="[position:relative] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:30px] [padding:26px_20px]">
            <span
              className="lp-7-line [position:absolute] [left:8%] [right:8%] [top:54px] [border-top:2px_dashed_#cbd6ee]"
              aria-hidden="true"
            />
            <div className="hla-flow [position:relative] [display:grid] [grid-template-columns:repeat(6,_minmax(0,_1fr))] [gap:12px]">
              {v.flow.map((f, i) => (
                <Fragment key={i}>
                  <button
                    className="[padding:0] [border:0] [background:transparent] [display:flex] [flex-direction:column] [align-items:center] [gap:10px] [font:inherit] [color:#0f1a4a] [text-align:center] [cursor:pointer]"
                    type="button"
                    onClick={f.pick}
                    aria-pressed={f.onStr}
                  >
                    <span
                      className="[position:relative] [width:56px] [height:56px] [border-radius:18px] [display:flex] [align-items:center] [justify-content:center] [outline:8px_solid_#ffffff]"
                      style={{ background: `${f.iconBg}`, color: `${f.iconFg}`, boxShadow: `${f.shadow}` }}
                    >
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
                        <path d={f.icon} />
                      </svg>
                      <span className="[position:absolute] [right:-9px] [top:-9px] [padding:1px_6px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-family:var(--font-landing-mono)] [font-size:10px] [font-weight:600] [color:#4a5272]">
                        {"L"}
                        {f.layerN}
                      </span>
                    </span>
                    <span
                      className="[width:100%] [box-sizing:border-box] [padding:14px_12px] [border-radius:18px] [display:flex] [flex-direction:column] [gap:6px] [min-height:112px]"
                      style={{ border: `1px solid ${f.border}`, background: `${f.bg}` }}
                    >
                      <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">
                        {"0"}
                        {f.n}
                      </span>
                      <b className="[font-size:15px] [font-weight:800]">{f.title}</b>
                      <span className="[font-size:12px] [color:#4a5272] [line-height:1.45] [word-break:break-word]">{f.desc}</span>
                    </span>
                  </button>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="[padding:72px_20px_0]">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:22px]">
          <h2 className="[margin:0] [font-size:38px] [font-weight:800] [letter-spacing:-0.035em]">
            {t("Хил ")}
            <span className="[color:var(--site-accent)]">{t("ба зарчим")}</span>
          </h2>
          <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:14px]">
            {v.principles.map((p, i) => (
              <Fragment key={i}>
                <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [position:relative] [overflow:hidden] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:12px]">
                  <span
                    className="[position:absolute] [left:0] [right:0] [top:0] [height:4px]"
                    aria-hidden="true"
                    style={{ background: `${p.fg}` }}
                  />
                  <span
                    className="[position:absolute] [right:14px] [bottom:-14px] [font-size:72px] [font-weight:800] [letter-spacing:-0.05em] [line-height:1]"
                    aria-hidden="true"
                    style={{ color: `${p.ghost}` }}
                  >
                    {"0"}
                    {p.n}
                  </span>
                  <div className="[display:flex] [align-items:center] [gap:12px]">
                    <span
                      className="[width:44px] [height:44px] [flex:none] [border-radius:14px] [display:flex] [align-items:center] [justify-content:center]"
                      style={{ background: `${p.bg}`, color: `${p.fg}` }}
                    >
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
                        <path d={p.icon} />
                      </svg>
                    </span>
                    <b className="[font-size:17px] [font-weight:800] [line-height:1.25]">{p.title}</b>
                  </div>
                  <span className="[position:relative] [font-size:13.5px] [color:#4a5272] [line-height:1.55]">{p.desc}</span>
                  <span
                    className="[position:relative] [margin-top:auto] [align-self:flex-start] [padding:3px_9px] [border-radius:8px] [font-family:var(--font-landing-mono)] [font-size:11px] [font-weight:600]"
                    style={{ background: `${p.bg}`, color: `${p.fg}` }}
                  >
                    {p.tag}
                  </span>
                </div>
              </Fragment>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
