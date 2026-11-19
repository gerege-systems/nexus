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

// The Developers page, from the design artboard landing/Developers.dc.html.
export default function DevelopersPage() {
  const v = useVals();
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/developers" />
      <Part1 v={v} />
      <section className="[padding:48px_20px_0]" id="steps">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:16px]">
          <Part2 />
          <Part3 />
        </div>
      </section>
      <Part4 />
      <Part5 />
      <SiteFooter />
    </div>
  );
}
