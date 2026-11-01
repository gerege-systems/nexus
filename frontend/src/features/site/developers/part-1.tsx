"use client";

import { Fragment } from "react";
import Link from "next/link";
import type { Vals } from "./vals";
import { useT } from "../t";

// Part 1 of the Developers design artboard (landing/Developers.dc.html).
export default function Part1({ v }: { v: Vals }) {
  const t = useT();
  return (
    <section className="[position:relative] [padding:64px_20px_0]">
      <div
        className="lp-water [position:absolute] [left:50%] [top:24px] [transform:translateX(-50%)] [font-size:220px] [font-weight:800] [letter-spacing:-0.05em] [color:#e6ecf9] [white-space:nowrap] [line-height:1] [pointer-events:none] [user-select:none]"
        aria-hidden="true"
      >
        {"pkg/nexus"}
      </div>
      <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:18px]">
        <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_0.95fr)_minmax(0,_1.1fr)] [gap:40px] [align-items:center]">
          <div className="[display:flex] [flex-direction:column] [gap:18px]">
            <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
              {t("ХӨГЖҮҮЛЭГЧИДЭД")}
            </span>
            <h1 className="lp-h1 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.045em] [line-height:1.1]">
              {t("App-аа бич —")}
              <br />
              <span className="[color:var(--site-accent)]">{t("бусдыг нь платформ хийнэ")}</span>
            </h1>
            <p className="[margin:0] [max-width:520px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
              {t("Бизнесийн логикоо Go модуль болгоод pkg/nexus гэрээг хэрэгжүүлнэ. Нэвтрэлт, эрх, цэс, суулгалт, аудит — платформынх.")}
            </p>
            <div className="[display:flex] [gap:10px] [flex-wrap:wrap]">
              <a
                className="[height:52px] [padding:0_24px] [border-radius:9999px] [background:linear-gradient(180deg,_var(--site-accent-2),_var(--site-accent))] [color:#ffffff] [font-size:15px] [font-weight:700] [display:flex] [align-items:center] [box-shadow:0_10px_24px_rgba(24,105,235,0.3)]"
                href="https://docs.nexus.gerege.net/"
              >
                {t("Баримт бичиг")}
              </a>
              <Link
                className="[height:52px] [padding:0_22px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:15px] [font-weight:700] [display:flex] [align-items:center]"
                href="/identity#idp"
              >
                {t("OIDC клиент холбох")}
              </Link>
            </div>
            <div className="[display:flex] [gap:10px] [flex-wrap:wrap]">
              <div className="[padding:10px_14px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [align-items:baseline] [gap:8px]">
                <b className="[font-size:18px] [font-weight:800] [color:#0b7a6b]">{t("3 мөр")}</b>
                <span className="[font-size:12.5px] [color:#4a5272]">{t("main.go-д хангалттай")}</span>
              </div>
              <div className="[padding:10px_14px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [align-items:baseline] [gap:8px]">
                <b className="[font-size:18px] [font-weight:800] [color:#0b7a6b]">{"250"}</b>
                <span className="[font-size:12.5px] [color:#4a5272]">{t("HTTP зам")}</span>
              </div>
              <div className="[padding:10px_14px] [border-radius:14px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [align-items:baseline] [gap:8px]">
                <b className="[font-size:18px] [font-weight:800] [color:#0b7a6b]">{"74%"}</b>
                <span className="[font-size:12.5px] [color:#4a5272]">{t("тест")}</span>
              </div>
            </div>
          </div>
          <div className="[position:relative]">
            <div
              className="[position:absolute] [inset:24px_-12px_-16px_24px] [border-radius:28px] [background:linear-gradient(135deg,_#eaf8f4,_var(--site-tint))] [transform:rotate(2deg)]"
              aria-hidden="true"
            />
            <div className="[position:relative] [background:#ffffff] [border:1px_solid_#dfe6f5] [border-radius:26px] [overflow:hidden] [box-shadow:0_34px_70px_-34px_rgba(15,26,74,0.45)]">
              <div className="[display:flex] [align-items:center] [gap:12px] [padding:10px_14px] [background:#f5f7fc] [border-bottom:1px_solid_#eceff7]">
                <span className="[display:flex] [gap:6px]">
                  <span className="[width:10px] [height:10px] [border-radius:50%] [background:#ef4444]" />
                  <span className="[width:10px] [height:10px] [border-radius:50%] [background:#f59e0b]" />
                  <span className="[width:10px] [height:10px] [border-radius:50%] [background:#22c55e]" />
                </span>
                <div className="[display:flex] [gap:4px]" role="tablist" aria-label={t("Жишээ код")}>
                  {v.tabs.map((t, i) => (
                    <Fragment key={i}>
                      <button
                        className="[height:32px] [padding:0_12px] [border-radius:9px] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [cursor:pointer]"
                        type="button"
                        role="tab"
                        aria-selected={t.onStr}
                        onClick={t.pick}
                        style={{ border: `1px solid ${t.border}`, background: `${t.bg}`, color: `${t.color}` }}
                      >
                        {t.label}
                      </button>
                    </Fragment>
                  ))}
                </div>
                <span className="[margin-left:auto] [font-family:var(--font-landing-mono)] [font-size:11px] [color:#5f6989]">{"Go"}</span>
              </div>
              <div className="[display:grid] [grid-template-columns:44px_minmax(0,_1fr)] [min-height:328px] [font-family:var(--font-landing-mono)] [font-size:13.5px] [line-height:1.85]">
                <div
                  className="[padding:16px_0] [background:#fafbfe] [border-right:1px_solid_#eceff7] [text-align:right]"
                  aria-hidden="true"
                >
                  {v.lines.map((l, i) => (
                    <Fragment key={i}>
                      <div className="[padding-right:12px] [color:#b8c0d6]">{l.n}</div>
                    </Fragment>
                  ))}
                </div>
                <div className="[padding:16px_18px] [overflow-x:auto]">
                  {v.lines.map((l, i) => (
                    <Fragment key={i}>
                      <div className="[white-space:pre] [margin:0_-18px] [padding:0_18px]" style={{ background: `${l.hl}` }}>
                        {l.toks.map((k, i) => (
                          <Fragment key={i}>
                            <span style={{ color: `${k.c}`, fontStyle: `${k.i}` }}>{k.t}</span>
                          </Fragment>
                        ))}
                      </div>
                    </Fragment>
                  ))}
                </div>
              </div>
              <div className="[padding:12px_16px] [background:#0f1a4a] [display:flex] [flex-direction:column] [gap:4px] [font-family:var(--font-landing-mono)] [font-size:12px]">
                <span className="[color:#a9c4f5]">
                  {"$ "}
                  <span className="[color:#ffffff]">{"go get …@vX.Y.Z"}</span>
                </span>
                <span className="[color:#7dd3a8]">{"✓ nexus.Register · host.Run() · catalog/apps.json · Ed25519"}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
