"use client";

import Link from "next/link";
import { useBrand } from "@/shared/brand-context";

import { useCopy } from "../copy";
import { useSiteConfig } from "../site-config";
import { useT } from "../t";

// Part 18 of the Home design artboard (landing/Home.dc.html).
export default function Part18() {
  const t = useT();
  const { text, set } = useCopy();
  const brand = useBrand();
  const { pages, sections } = useSiteConfig();
  const mark = (brand.name.trim().split(/\s+/).pop() ?? brand.name).toUpperCase();
  return (
    <section className="[padding:88px_20px_0]" id="start">
      <div className="lp-2 [position:relative] [overflow:hidden] [max-width:1200px] [margin:0_auto] [border-radius:36px] [padding:48px] [box-sizing:border-box] [background:linear-gradient(135deg,_#ffffff_0%,_#eef3fd_55%,_#dfe8fd_100%)] [border:1px_solid_#dfe6f5] [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [gap:36px] [align-items:center]">
        <div
          className="lp-water [position:absolute] [right:-20px] [bottom:-58px] [font-size:220px] [font-weight:800] [letter-spacing:-0.05em] [line-height:1] [color:rgba(24,105,235,0.045)] [white-space:nowrap] [pointer-events:none] [user-select:none]"
          aria-hidden="true"
        >
          {mark}
        </div>
        <div
          className="[position:absolute] [left:-120px] [top:-120px] [width:320px] [height:320px] [border-radius:50%] [border:1px_solid_rgba(24,105,235,0.10)] [box-shadow:0_0_0_40px_rgba(24,105,235,0.025),_0_0_0_80px_rgba(24,105,235,0.02)] [pointer-events:none]"
          aria-hidden="true"
        />
        <div className="[position:relative] [display:flex] [flex-direction:column] [gap:20px]">
          <span className="[align-self:flex-start] [display:inline-flex] [align-items:center] [gap:8px] [padding:6px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#dfe6f5] [font-size:12px] [font-weight:800] [letter-spacing:0.08em] [color:var(--site-accent)]">
            <span className="[width:8px] [height:8px] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
            {text("website.cta.eyebrow")}
          </span>
          <h2 className="lp-h2 [margin:0] [font-size:36px] [font-weight:800] [letter-spacing:-0.04em] [line-height:1.12]">
            {text("website.cta.title")}
            {/* The default second line only under the default first one. */}
            {(!set("website.cta.title") || set("website.cta.title_2")) && text("website.cta.title_2") ? (
              <>
                <br />
                <span className="[color:var(--site-accent)]">{text("website.cta.title_2")}</span>
              </>
            ) : null}
          </h2>
          <p className="[margin:0] [max-width:520px] [font-size:16.5px] [color:#4a5272] [line-height:1.6]">{text("website.cta.lede")}</p>
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_11px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#dfe6f5] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[color:#5b3fc4]">{"✓"}</span>
              {t("Танилт")}
            </span>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_11px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#dfe6f5] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[color:var(--site-accent)]">{"✓"}</span>
              {t("Эрх")}
            </span>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_11px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#dfe6f5] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[color:#5b3fc4]">{"✓"}</span>
              {t("Гарын үсэг")}
            </span>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_11px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#dfe6f5] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[color:#0b7a6b]">{"✓"}</span>
              {"AI"}
            </span>
            <span className="[display:inline-flex] [align-items:center] [gap:6px] [padding:5px_11px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#dfe6f5] [font-size:12.5px] [font-weight:700] [color:#2b3664]">
              <span className="[color:#b23a26]">{"✓"}</span>
              {t("Хяналт")}
            </span>
          </div>
          <div className="[display:flex] [gap:10px] [flex-wrap:wrap]">
            <Link
              className="[height:52px] [padding:0_24px] [border-radius:9999px] [background:linear-gradient(180deg,_var(--site-accent-2),_var(--site-accent))] [color:#ffffff] [font-size:15px] [font-weight:700] [display:flex] [align-items:center] [box-shadow:0_10px_24px_rgba(24,105,235,0.3)]"
              href="/login"
            >
              {text("website.action.visit_platform")}
            </Link>
            {pages ? (
              <Link
                className="[height:52px] [padding:0_22px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:15px] [font-weight:700] [display:flex] [align-items:center]"
                href="/developers"
              >
                {text("website.action.for_developers")}
              </Link>
            ) : null}
          </div>
        </div>
        <div className="[position:relative] [display:flex] [flex-direction:column] [gap:10px]">
          <a
            className="lp-card [padding:16px_18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#dfe6f5] [color:#0f1a4a] [display:flex] [align-items:center] [gap:14px] [box-shadow:0_10px_24px_-18px_rgba(15,26,74,0.35)]"
            href="https://eidmongolia.mn/"
          >
            <span className="[width:46px] [height:46px] [flex:none] [border-radius:14px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:12px] [font-weight:800]">
              {"e-ID"}
            </span>
            <span className="[flex:1] [display:flex] [flex-direction:column] [gap:2px] [min-width:0]">
              <b className="[font-size:16px] [font-weight:800]">{"e-ID Mongolia"}</b>
              <span className="[font-size:13px] [color:#4a5272]">{"eidmongolia.mn"}</span>
            </span>
            <span
              className="[width:34px] [height:34px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-weight:800]"
              aria-hidden="true"
            >
              {"→"}
            </span>
          </a>
          {sections.includes("audiences") ? (
            <Link
              className="lp-card [padding:16px_18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#dfe6f5] [color:#0f1a4a] [display:flex] [align-items:center] [gap:14px] [box-shadow:0_10px_24px_-18px_rgba(15,26,74,0.35)]"
              href="/#audiences"
            >
              <span className="[width:46px] [height:46px] [flex:none] [border-radius:14px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:12px] [font-weight:800]">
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
                  <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4" />
                </svg>
              </span>
              <span className="[flex:1] [display:flex] [flex-direction:column] [gap:2px] [min-width:0]">
                <b className="[font-size:16px] [font-weight:800]">{t("Байгууллагад")}</b>
                <span className="[font-size:13px] [color:#4a5272]">
                  {t("Nexus нэвтрүүлэх, ажилтнаа элсүүлэх").replace("Nexus", brand.name)}
                </span>
              </span>
              <span
                className="[width:34px] [height:34px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-weight:800]"
                aria-hidden="true"
              >
                {"→"}
              </span>
            </Link>
          ) : null}
          {pages ? (
            <Link
              className="lp-card [padding:16px_18px] [border-radius:20px] [background:#ffffff] [border:1px_solid_#dfe6f5] [color:#0f1a4a] [display:flex] [align-items:center] [gap:14px] [box-shadow:0_10px_24px_-18px_rgba(15,26,74,0.35)]"
              href="/developers"
            >
              <span className="[width:46px] [height:46px] [flex:none] [border-radius:14px] [background:#eaf8f4] [color:#0b7a6b] [display:flex] [align-items:center] [justify-content:center] [font-size:12px] [font-weight:800]">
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
                  <path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16" />
                </svg>
              </span>
              <span className="[flex:1] [display:flex] [flex-direction:column] [gap:2px] [min-width:0]">
                <b className="[font-size:16px] [font-weight:800]">{t("Хөгжүүлэгчид")}</b>
                <span className="[font-size:13px] [color:#4a5272]">{t("App бичих, каталогт нэмэх")}</span>
              </span>
              <span
                className="[width:34px] [height:34px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-weight:800]"
                aria-hidden="true"
              >
                {"→"}
              </span>
            </Link>
          ) : null}
          <div className="[display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:8px]">
            <div className="[padding:12px_10px] [border-radius:16px] [background:rgba(255,255,255,0.75)] [border:1px_solid_#dfe6f5] [display:flex] [flex-direction:column] [gap:2px] [text-align:center]">
              <b className="[font-size:20px] [font-weight:800] [letter-spacing:-0.03em] [color:var(--site-accent)]">{"e-ID"}</b>
              <span className="[font-size:11.5px] [font-weight:600] [color:#4a5272]">{"Mongolia"}</span>
            </div>
            <div className="[padding:12px_10px] [border-radius:16px] [background:rgba(255,255,255,0.75)] [border:1px_solid_#dfe6f5] [display:flex] [flex-direction:column] [gap:2px] [text-align:center]">
              <b className="[font-size:20px] [font-weight:800] [letter-spacing:-0.03em] [color:#0b7a6b]">{"RLS"}</b>
              <span className="[font-size:11.5px] [font-weight:600] [color:#4a5272]">{t("тусгаарлалт")}</span>
            </div>
            <div className="[padding:12px_10px] [border-radius:16px] [background:rgba(255,255,255,0.75)] [border:1px_solid_#dfe6f5] [display:flex] [flex-direction:column] [gap:2px] [text-align:center]">
              <b className="[font-size:20px] [font-weight:800] [letter-spacing:-0.03em] [color:#5b3fc4]">{"5"}</b>
              <span className="[font-size:11.5px] [font-weight:600] [color:#4a5272]">{t("AI провайдер")}</span>
            </div>
            <div className="[padding:12px_10px] [border-radius:16px] [background:rgba(255,255,255,0.75)] [border:1px_solid_#dfe6f5] [display:flex] [flex-direction:column] [gap:2px] [text-align:center]">
              <b className="[font-size:20px] [font-weight:800] [letter-spacing:-0.03em] [color:#9a5a00]">{"4"}</b>
              <span className="[font-size:11.5px] [font-weight:600] [color:#4a5272]">{t("native платформ")}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
