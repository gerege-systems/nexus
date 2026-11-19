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
import "../site.css";
import { useT } from "../t";

// The Applications page, from the design artboard landing/Apps.dc.html.
export default function ApplicationsPage() {
  const t = useT();
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/applications" />
      <section className="[position:relative] [padding:64px_20px_0]">
        <Part1 />
        <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:18px]">
          <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_0.85fr)_minmax(0,_1.15fr)] [gap:40px] [align-items:center]">
            <Part2 />
            <Part3 />
          </div>
        </div>
      </section>
      <section className="[padding:48px_20px_0]">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:16px]">
          <Part4 />
          <Part5 />
        </div>
      </section>
      <section className="[padding:80px_20px_0]" id="signing">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part6 />
          <div className="lp-2 [display:grid] [grid-template-columns:340px_minmax(0,_1fr)] [gap:16px] [align-items:stretch]">
            <Part7 />
            <Part8 />
          </div>
          <Part9 />
        </div>
      </section>
      <section className="[padding:80px_20px_0]" id="mini">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <div
            className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [gap:16px] [align-items:stretch]"
            aria-label={t("Mini app ба native")}
          >
            <Part10 />
            <div className="[position:relative] [overflow:hidden] [background:linear-gradient(160deg,_#ffffff_0%,_var(--site-tint)_100%)] [border:1px_solid_#dfe6f5] [border-radius:30px] [padding:28px] [display:flex] [flex-direction:column] [gap:18px]">
              <Part11 />
              <Part12 />
            </div>
          </div>
        </div>
      </section>
      <Part13 />
      <SiteFooter />
    </div>
  );
}
