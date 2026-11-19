"use client";

import Link from "next/link";

import { useBrand } from "@/shared/brand-context";

import { useCopy } from "../copy";
import LandingPicture from "../landing-picture";
import { useSiteConfig } from "../site-config";

const chip =
  "[display:inline-flex] [align-items:center] [gap:6px] [padding:7px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:600] [color:#2b3664]";

/**
 * The page's first screen, in the deployment's words: `website.hero.*` (and
 * the older `website.view.hero_*` a distribution may still write), the brand's
 * name as the watermark and the tag, and its picture (LANDING_MEDIA_FILE) when
 * it has one.
 */
export default function Hero() {
  const { text, set } = useCopy();
  const brand = useBrand();
  const { pages, media } = useSiteConfig();
  const mark = (brand.name.trim().split(/\s+/).pop() ?? brand.name).toUpperCase();
  const eyebrow = text("website.hero.proof_title", "website.view.hero_eyebrow");
  const line1 = text("website.hero.title_1", "website.view.hero_title_lead");
  // power-grid wrote its second line in two parts.
  const line2 = set("website.view.hero_title_highlight")
    ? `${text("website.view.hero_title_highlight" as never)} ${text("website.view.hero_title_tail" as never)}`
    : text("website.hero.title_2");
  const lede = text("website.hero.lede", "website.view.hero_lede");
  const chips = (
    ["website.hero.chip_1", "website.hero.chip_2", "website.hero.chip_3", "website.hero.chip_4", "website.hero.chip_5"] as const
  )
    .map((key) => text(key))
    .filter(Boolean);
  return (
    <section className="[position:relative] [padding:64px_20px_0]" id="hero">
      <div
        className="lp-water [position:absolute] [left:50%] [top:24px] [transform:translateX(-50%)] [font-size:220px] [font-weight:800] [letter-spacing:-0.05em] [color:#e6ecf9] [white-space:nowrap] [line-height:1] [pointer-events:none] [user-select:none]"
        aria-hidden="true"
      >
        {mark}
      </div>
      <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [align-items:center] [gap:18px] [text-align:center] [padding-top:20px]">
        {eyebrow ? (
          <span className="[display:inline-flex] [align-items:center] [gap:8px] [padding:7px_14px_7px_8px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [font-weight:700] [color:#2b3664]">
            <span className="[padding:2px_8px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:11px]">
              {mark}
            </span>
            {eyebrow}
          </span>
        ) : null}
        <h1 className="lp-h1 [margin:0] [font-size:64px] [font-weight:800] [letter-spacing:-0.05em] [line-height:1.03]">
          {line1}
          {line2.trim() ? (
            <>
              <br />
              <span className="[color:var(--site-accent)]">{line2}</span>
            </>
          ) : null}
        </h1>
        {lede ? <p className="[margin:0] [max-width:720px] [font-size:18px] [color:#4a5272] [line-height:1.6]">{lede}</p> : null}
        <div className="[display:flex] [gap:10px] [flex-wrap:wrap] [justify-content:center]">
          <Link
            className="[height:52px] [padding:0_24px] [border-radius:9999px] [background:linear-gradient(180deg,_var(--site-accent-2),_var(--site-accent))] [color:#ffffff] [font-size:15px] [font-weight:700] [display:flex] [align-items:center] [box-shadow:0_10px_24px_color-mix(in_srgb,_var(--site-accent)_30%,_transparent)]"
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
          ) : brand.docsUrl ? (
            <a
              className="[height:52px] [padding:0_22px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:15px] [font-weight:700] [display:flex] [align-items:center]"
              href={brand.docsUrl}
            >
              {text("website.menu.docs")}
            </a>
          ) : null}
        </div>
        {chips.length > 0 ? (
          <div className="[display:flex] [gap:8px] [flex-wrap:wrap] [justify-content:center]">
            {chips.map((label) => (
              <span key={label} className={chip}>
                <span className="[color:#0b7a6b]">✓</span>
                {label}
              </span>
            ))}
          </div>
        ) : null}
        {media.hero ? (
          <LandingPicture
            image={media.hero}
            alt={text("website.media.hero_alt")}
            sizes="(max-width: 1200px) 100vw, 1200px"
            priority
            className="[display:block] [margin-top:24px] [max-width:100%]"
            imgClassName="[display:block] [max-width:100%] [height:auto] [margin:0_auto] [border-radius:28px]"
          />
        ) : null}
      </div>
    </section>
  );
}
