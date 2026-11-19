"use client";

import { Fragment } from "react";
import type { Vals } from "./vals";
import { useT } from "../t";

// Part 2 of the Architecture design artboard (landing/Architecture.dc.html).
export default function Part2({ v }: { v: Vals }) {
  const t = useT();
  return (
    <div className="[background:linear-gradient(180deg,_#ffffff,_#eef3fd)] [border:1px_solid_#e6eaf5] [border-radius:32px] [overflow:hidden] [display:flex] [flex-direction:column]">
      <div className="[display:flex] [align-items:center] [gap:8px] [padding:14px_16px] [border-bottom:1px_solid_#e6eaf5] [flex-wrap:wrap]">
        <div className="[display:flex] [padding:3px] [background:#eceff7] [border-radius:12px]" role="group" aria-label={t("Харах өнцөг")}>
          {v.views.map((v, i) => (
            <Fragment key={i}>
              <button
                className="[height:34px] [padding:0_12px] [border:0] [border-radius:9px] [color:#0f1a4a] [font:inherit] [cursor:pointer]"
                type="button"
                onClick={v.pick}
                aria-pressed={v.onStr}
                style={{ background: `${v.bg}`, boxShadow: `${v.shadow}`, fontSize: "13px", fontWeight: "700" }}
              >
                {v.label}
              </button>
            </Fragment>
          ))}
        </div>
        <div className="[display:flex] [padding:3px] [background:#eceff7] [border-radius:12px]" role="group" aria-label={t("Загвар")}>
          {v.looks.map((lk, i) => (
            <Fragment key={i}>
              <button
                className="[height:34px] [padding:0_12px] [border:0] [border-radius:9px] [color:#0f1a4a] [font:inherit] [cursor:pointer]"
                type="button"
                onClick={lk.pick}
                aria-pressed={lk.onStr}
                style={{ background: `${lk.bg}`, boxShadow: `${lk.shadow}`, fontSize: "13px", fontWeight: "700" }}
              >
                {lk.label}
              </button>
            </Fragment>
          ))}
        </div>
        <button
          className="[height:40px] [padding:0_14px] [border:1px_solid_#e6eaf5] [border-radius:12px] [background:#ffffff] [color:#0f1a4a] [font:inherit] [display:flex] [align-items:center] [gap:6px] [cursor:pointer]"
          type="button"
          onClick={v.toggleSettings}
          aria-expanded={v.settingsStr}
          aria-controls="hla-settings"
          style={{ fontSize: "13px", fontWeight: "700" }}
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
            <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
            <circle cx="16" cy="6" r="2" />
            <circle cx="10" cy="12" r="2" />
            <circle cx="18" cy="18" r="2" />
          </svg>
          {t("Тохиргоо")}
        </button>
      </div>
      {v.settingsOpen ? (
        <>
          <div
            className="[padding:14px_16px] [border-bottom:1px_solid_#e6eaf5] [background:#f8fafd] [display:grid] [grid-template-columns:repeat(auto-fit,_minmax(180px,_1fr))] [gap:14px_20px] [align-items:end]"
            id="hla-settings"
          >
            {v.sliders.map((sl, i) => (
              <Fragment key={i}>
                <label className="[display:flex] [flex-direction:column] [gap:6px] [font-size:12px] [font-weight:700] [color:#2b3664]">
                  <span className="[display:flex] [justify-content:space-between]">
                    <span>{sl.label}</span>
                    <span className="[font-family:var(--font-landing-mono)] [color:var(--site-accent)]">{sl.text}</span>
                  </span>
                  <input
                    className="[width:100%] [accent-color:var(--site-accent)]"
                    type="range"
                    min={sl.min}
                    max={sl.max}
                    step={sl.step}
                    value={sl.value}
                    onChange={sl.onInput}
                  />
                </label>
              </Fragment>
            ))}
            <button
              className="[height:36px] [border:1px_solid_#e6eaf5] [border-radius:10px] [background:#ffffff] [color:#0f1a4a] [font:inherit] [cursor:pointer]"
              type="button"
              onClick={v.resetView}
              style={{ fontSize: "13px", fontWeight: "700" }}
            >
              {t("Анхны байдал")}
            </button>
          </div>
        </>
      ) : null}
      <div
        className="[display:grid] [grid-template-columns:repeat(5,_minmax(0,_1fr))] [gap:6px] [padding:10px_16px] [border-bottom:1px_solid_#e6eaf5]"
        role="radiogroup"
        aria-label={t("Давхаргын дараалал")}
      >
        {v.layers.map((L, i) => (
          <Fragment key={i}>
            <button
              className="[min-width:0] [height:40px] [padding:0_8px_0_5px] [border-radius:12px] [display:flex] [align-items:center] [gap:8px] [font:inherit] [color:#0f1a4a] [text-align:left] [cursor:pointer]"
              type="button"
              role="radio"
              onClick={L.pick}
              aria-checked={L.onStr}
              style={{ border: `1px solid ${L.tagBorder}`, background: `${L.tagBg}` }}
            >
              <span
                className="[width:26px] [height:26px] [flex:none] [border-radius:8px] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [display:flex] [align-items:center] [justify-content:center]"
                style={{ background: `${L.tint}`, color: `${L.fg}` }}
              >
                {L.n}
              </span>
              <span className="[flex:1] [min-width:0] [font-size:13px] [font-weight:700] [white-space:nowrap] [overflow:hidden] [text-overflow:ellipsis]">
                {L.short}
              </span>
              <span className="[font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">{L.compsN}</span>
            </button>
          </Fragment>
        ))}
      </div>
      <div className="hla-stage [position:relative] [flex:1] [overflow:hidden]" style={{ minHeight: `${v.stageH}px` }}>
        <div
          className="hla-scene [position:absolute] [left:50%] [top:50%] [width:860px] [margin-left:-430px]"
          style={{ height: `${v.stageH}px`, marginTop: `-${v.halfH}px` }}
        >
          <div
            className="[position:absolute] [inset:0] [transform-origin:center_center] [transition:transform_.4s]"
            style={{ transform: `scale(${v.fit})` }}
          >
            <div
              className="hla-rig [position:absolute] [width:520px] [height:300px] [transform-style:preserve-3d]"
              style={{ left: `${v.rigLeft}px`, top: `${v.rigTop}px`, transform: `rotateX(${v.ax}deg) rotateZ(${v.az}deg)` }}
            >
              {v.layers.map((L, i) => (
                <Fragment key={i}>
                  <div
                    className="hla-layer [position:absolute] [inset:0] [transform-style:preserve-3d]"
                    style={{ transform: `translateZ(${L.z}px)`, opacity: `${L.opacity}` }}
                  >
                    <div
                      className="[position:absolute] [inset:0] [border-radius:26px] [transform:translateZ(-8px)]"
                      style={{ background: `${L.side}` }}
                    />
                    <div
                      className="[position:absolute] [inset:0] [border-radius:26px] [transform:translateZ(-4px)]"
                      style={{ background: `${L.side}` }}
                    />
                    <button
                      className="[position:absolute] [inset:0] [padding:0] [border-radius:26px] [cursor:pointer]"
                      type="button"
                      onClick={L.pick}
                      aria-label={L.name}
                      aria-pressed={L.onStr}
                      style={{ border: `${L.borderW}px solid ${L.edge}`, background: `${L.plane}`, boxShadow: `${L.glow}` }}
                    />
                    <span
                      className="[position:absolute] [left:26px] [bottom:16px] [display:flex] [align-items:center] [gap:10px] [pointer-events:none] [font-family:var(--font-landing-mono)] [font-size:15px] [font-weight:600]"
                      style={{ color: `${L.fg}`, opacity: `${L.labelOpacity}` }}
                    >
                      {"L"}
                      {L.n}
                      {" · "}
                      {L.short}
                      <span className="[font-size:12px] [font-weight:500] [color:#5f6989]">{L.count}</span>
                    </span>
                    {L.showComps ? (
                      <>
                        {L.comps.map((c, i) => (
                          <Fragment key={i}>
                            <div
                              className="[position:absolute] [transform-style:preserve-3d] [pointer-events:none]"
                              style={{
                                left: `${c.x}px`,
                                top: `${c.y}px`,
                                width: `${c.w}px`,
                                height: `${c.h}px`,
                                opacity: `${L.compOpacity}`,
                              }}
                            >
                              <div
                                className="[position:absolute] [inset:0] [border-radius:14px] [transform:translateZ(5px)]"
                                style={{ background: `${L.side}` }}
                              />
                              <div
                                className="[position:absolute] [inset:0] [border-radius:14px] [transform:translateZ(10px)]"
                                style={{ background: `${L.side}` }}
                              />
                              <div
                                className="[position:absolute] [inset:0] [border-radius:14px] [transform:translateZ(15px)] [display:flex] [align-items:center] [gap:10px] [padding:0_12px] [box-sizing:border-box]"
                                style={{ background: `${L.compBg}`, border: `1px solid ${L.edge}` }}
                              >
                                <span
                                  className="[width:30px] [height:30px] [flex:none] [border-radius:9px] [display:flex] [align-items:center] [justify-content:center]"
                                  style={{ background: `${L.tint}`, color: `${L.fg}` }}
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
                                <b className="[font-size:12.5px] [font-weight:800] [line-height:1.2]">{c.name}</b>
                              </div>
                            </div>
                          </Fragment>
                        ))}
                      </>
                    ) : null}
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
