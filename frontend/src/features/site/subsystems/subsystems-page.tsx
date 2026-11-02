"use client";

import SiteFooter from "../site-footer";
import Flow from "../home/flow";
import SiteHeader from "../site-header";
import Part1 from "./part-1";
import Part12 from "./part-12";
import Part13 from "./part-13";
import Part14 from "./part-14";
import Part15 from "./part-15";
import Part16 from "./part-16";
import Part17 from "./part-17";
import Part18 from "./part-18";
import Part19 from "./part-19";
import Part20 from "./part-20";
import Part21 from "./part-21";
import "../site.css";

// The Subsystems page, from the design artboard landing/Subsystems.dc.html.
export default function SubsystemsPage() {
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/subsystems" />
      <Part1 />
      <section className="[padding:36px_20px_0]">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:16px]">
          <Flow />
          <div className="lp-2 [position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#ffffff_0%,_#eef3fd_60%,_#dfe8fd_100%)] [border:1px_solid_#dfe6f5] [border-radius:32px] [padding:32px] [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1.1fr)] [gap:32px] [align-items:center]">
            <Part12 />
            <div className="[position:relative] [background:#ffffff] [border:1px_solid_#e3e9f6] [border-radius:24px] [overflow:hidden] [box-shadow:0_24px_50px_-32px_rgba(15,26,74,0.4)]">
              <Part13 />
              <Part14 />
            </div>
          </div>
          <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:14px]">
            <Part15 />
            <Part16 />
            <Part21 />
          </div>
        </div>
      </section>
      <section className="[padding:80px_20px_0]" id="core">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part17 />
          <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:14px]">
            <Part18 />
            <Part19 />
          </div>
        </div>
      </section>
      <Part20 />
      <SiteFooter />
    </div>
  );
}
