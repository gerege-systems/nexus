"use client";

import SiteFooter from "../site-footer";
import SiteHeader from "../site-header";
import Part1 from "./part-1";
import Part2 from "./part-2";
import Part3 from "./part-3";
import Part4 from "./part-4";
import Part5 from "./part-5";
import Part6 from "./part-6";
import Part7 from "./part-7";
import Part8 from "./part-8";
import Part9 from "./part-9";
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

// The Home page, from the design artboard landing/Home.dc.html.
export default function HomePage() {
  const v = useVals();
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/" />
      <section className="[position:relative] [padding:64px_20px_0]">
        <Part1 />
        <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:18px]">
          <Part2 />
          <div className="[margin-top:28px]">
            <div className="[background:linear-gradient(180deg,_#ffffff,_#f3f6fd)] [border:1px_solid_#e3e9f6] [border-radius:32px] [padding:28px] [display:flex] [flex-direction:column] [gap:14px] [box-shadow:0_30px_60px_-36px_rgba(15,26,74,0.3)]">
              <Part3 />
              <Part4 />
              <Part5 />
            </div>
          </div>
          <Part6 />
        </div>
      </section>
      <section className="[padding:80px_20px_0]" id="services">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part7 />
          <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:14px]">
            <Part8 />
            <Part9 />
          </div>
        </div>
      </section>
      <section className="[padding:80px_20px_0]" id="audiences">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part10 />
          <div className="lp-4 [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:14px]">
            <Part11 />
            <Part12 />
          </div>
        </div>
      </section>
      <section className="[padding:80px_20px_0]">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part13 />
          <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:16px]">
            <Part14 />
            <Part15 />
          </div>
        </div>
      </section>
      <Part16 />
      <Part17 v={v} />
      <Part18 />
      <SiteFooter />
    </div>
  );
}
