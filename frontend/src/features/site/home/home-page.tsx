"use client";

import { Fragment, type ReactNode } from "react";

import type { SiteSection } from "../landing";
import Hero from "../sections/hero";
import Services from "../sections/services";
import Storefront from "../sections/storefront";
import { Architecture, Capabilities, Platform, Showcase, Technology, Trust } from "../sections/worded";
import { useSiteConfig } from "../site-config";
import SiteFooter from "../site-footer";
import SiteHeader from "../site-header";
import Part3 from "./part-3";
import Part4 from "./part-4";
import Part5 from "./part-5";
import Part6 from "./part-6";
import Part10 from "./part-10";
import Part11 from "./part-11";
import Part12 from "./part-12";
import Part13 from "./part-13";
import Part14 from "./part-14";
import Part15 from "./part-15";
import Part16 from "./part-16";
import Part17 from "./part-17";
import Part18 from "./part-18";
import { useVals } from "./vals";
import "../site.css";

/**
 * The front page: the sections this deployment names (LANDING_SECTIONS), in
 * its order — by default the 2026-11 design's own page — and a store
 * deployment's catalogue, as the page (LANDING_STOREFRONT=top) or under the
 * hero ("below").
 */
export default function HomePage() {
  const v = useVals();
  const { sections, pages, apps, storefront } = useSiteConfig();
  const draw: Record<SiteSection, () => ReactNode> = {
    hero: () => <Hero />,
    // The platform drawn as its request path; the link to its 3D view only
    // where the platform's own pages are.
    flow: () => (
      <section className="[padding:0_20px]" id="flow">
        <div className="[max-width:1200px] [margin:28px_auto_0] [display:flex] [flex-direction:column] [gap:18px]">
          <div className="[background:linear-gradient(180deg,_#ffffff,_#f3f6fd)] [border:1px_solid_#e3e9f6] [border-radius:32px] [padding:28px] [display:flex] [flex-direction:column] [gap:14px] [box-shadow:0_30px_60px_-36px_rgba(15,26,74,0.3)]">
            <Part3 />
            <Part4 />
            <Part5 />
          </div>
          {pages ? <Part6 /> : null}
        </div>
      </section>
    ),
    services: () => <Services />,
    audiences: () => (
      <section className="[padding:80px_20px_0]" id="audiences">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part10 />
          <div className="lp-4 [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:14px]">
            <Part11 />
            <Part12 />
          </div>
        </div>
      </section>
    ),
    // Cards that lead to the platform's own pages: nothing where those are not.
    explore: () =>
      pages ? (
        <section className="[padding:80px_20px_0]" id="explore">
          <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
            <Part13 />
            <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:16px]">
              <Part14 />
              <Part15 />
            </div>
          </div>
        </section>
      ) : null,
    capabilities: () => <Capabilities />,
    showcase: () => <Showcase />,
    technology: () => <Technology />,
    architecture: () => <Architecture />,
    platform: () => <Platform />,
    trust: () => <Trust />,
    proof: () => <Part16 />,
    faq: () => <Part17 v={v} />,
    cta: () => <Part18 />,
  };
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/" />
      {apps && storefront === "top" ? (
        <Storefront apps={apps} hero />
      ) : (
        sections.map((section) => (
          <Fragment key={section}>
            {draw[section]()}
            {apps && section === "hero" ? <Storefront apps={apps} hero={false} /> : null}
          </Fragment>
        ))
      )}
      <SiteFooter />
    </div>
  );
}
