"use client";

import SiteFooter from "../site-footer";
import SiteHeader from "../site-header";
import Part1 from "./part-1";
import Part2 from "./part-2";
import Part3 from "./part-3";
import Part4 from "./part-4";
import Part5 from "./part-5";
import { useVals } from "./vals";
import "../site.css";

// The Architecture page, from the design artboard landing/Architecture.dc.html.
export default function ArchitecturePage() {
  const v = useVals();
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/architecture" />
      <Part1 />
      <section className="[padding:28px_20px_0]">
        <div className="hla-grid [max-width:1200px] [margin:0_auto] [display:grid] [grid-template-columns:minmax(0,_1fr)_320px] [gap:16px] [align-items:stretch]">
          <Part2 v={v} />
          <Part3 v={v} />
        </div>
      </section>
      <Part4 v={v} />
      <Part5 />
      <SiteFooter />
    </div>
  );
}
