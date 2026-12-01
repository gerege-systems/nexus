"use client";

import { Fragment } from "react";
import Link from "next/link";
import type { Vals } from "./vals";
import { useT } from "../t";

// Part 17 of the Home design artboard (landing/Home.dc.html).
export default function Part17({ v }: { v: Vals }) {
  const t = useT();
  return (
    <section className="[padding:80px_20px_0]" id="faq">
      <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
        <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_0.85fr)_minmax(0,_2fr)] [gap:32px] [align-items:stretch]">
          <div className="[display:flex] [flex-direction:column] [gap:16px]">
            <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
              {t("ТҮГЭЭМЭЛ АСУУЛТ")}
            </span>
            <h2 className="lp-h2 [margin:0] [font-size:40px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.08]">
              {t("Шударга")}
              <br />
              <span className="[color:var(--site-accent)]">{t("хариултууд")}</span>
            </h2>
            <p className="[margin:0] [max-width:680px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
              {t("Nexus юу хийдэг, юу хийдэггүйг нуухгүй.")}
            </p>
            <div className="[margin-top:auto] [padding:20px] [border-radius:22px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px]">
              <span className="[width:42px] [height:42px] [border-radius:14px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
              </span>
              <b className="[font-size:16px] [font-weight:800]">{t("Хаалттай платформ")}</b>
              <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
                {t("Платформ хаалттай: зөвхөн урьдчилан бүртгэгдсэн эсвэл урилгатай хүн нэвтэрнэ.")}
              </span>
              <Link className="[font-size:13px] [font-weight:700]" href="/login">
                {t("Нэвтрэх →")}
              </Link>
            </div>
            <div className="[padding:20px] [border-radius:22px] [background:linear-gradient(160deg,_#ffffff_0%,_var(--site-tint)_100%)] [border:1px_solid_#dfe6f5] [display:flex] [flex-direction:column] [gap:12px]">
              <span className="[width:42px] [height:42px] [border-radius:14px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                  <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5" />
                </svg>
              </span>
              <b className="[font-size:16px] [font-weight:800]">{t("Баримт бичиг")}</b>
              <span className="[font-size:13px] [color:#4a5272] [line-height:1.55]">
                {t("Кодоос уншиж бичсэн архитектур, app бичих, танилт, ажиллагаа.")}
              </span>
              <a
                className="[font-family:var(--font-landing-mono)] [font-size:12.5px] [font-weight:600]"
                href="https://docs.nexus.gerege.net/"
              >
                {"docs.nexus.gerege.net →"}
              </a>
            </div>
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:10px]">
            {v.faq.map((q, i) => (
              <Fragment key={i}>
                <div
                  className="[position:relative] [background:#ffffff] [border-radius:20px] [overflow:hidden]"
                  style={{ border: `1px solid ${q.border}`, boxShadow: `${q.shadow}` }}
                >
                  <span
                    className="[position:absolute] [left:0] [top:0] [bottom:0] [width:4px]"
                    aria-hidden="true"
                    style={{ background: `${q.bar}` }}
                  />
                  <button
                    className="[width:100%] [padding:18px_20px_18px_22px] [border:0] [background:transparent] [display:flex] [align-items:center] [gap:16px] [font:inherit] [color:#0f1a4a] [text-align:left] [cursor:pointer]"
                    type="button"
                    onClick={q.toggle}
                    aria-expanded={q.openStr}
                  >
                    <span
                      className="[flex:none] [width:36px] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:600]"
                      style={{ color: `${q.numFg}` }}
                    >
                      {q.num}
                    </span>
                    <span className="[flex:1] [font-size:16px] [font-weight:800]">{q.q}</span>
                    <span
                      className="[width:32px] [height:32px] [flex:none] [border-radius:50%] [display:flex] [align-items:center] [justify-content:center] [font-size:18px] [font-weight:700]"
                      aria-hidden="true"
                      style={{ background: `${q.iconBg}`, color: `${q.iconFg}` }}
                    >
                      {q.icon}
                    </span>
                  </button>
                  {q.open ? (
                    <>
                      <p className="[margin:0] [padding:0_68px_20px_74px] [font-size:14.5px] [color:#4a5272] [line-height:1.65]">{q.a}</p>
                    </>
                  ) : null}
                </div>
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
