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
import { useVals } from "./vals";
import "../site.css";

// The Console page, from the design artboard landing/Console.dc.html.
export default function ConsolePage() {
  const v = useVals();
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/console" />
      <section className="[position:relative] [padding:64px_20px_0]">
        <Part1 />
        <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:18px]">
          <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_0.95fr)_minmax(0,_1.1fr)] [gap:40px] [align-items:stretch]">
            <Part2 />
            <div className="[background:#ffffff] [border:1px_solid_#e3e9f6] [border-radius:26px] [overflow:hidden] [box-shadow:0_34px_70px_-34px_rgba(15,26,74,0.45)] [display:flex] [flex-direction:column]">
              <Part3 />
              <Part4 />
            </div>
          </div>
        </div>
      </section>
      <Part5 v={v} />
      <section className="[padding:80px_20px_0]" id="reliability">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part6 />
          <Part7 />
          <Part8 />
        </div>
      </section>
      <Part9 />
      <SiteFooter />
    </div>
  );
}
