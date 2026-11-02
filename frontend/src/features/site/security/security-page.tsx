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
import Part19 from "./part-19";
import Part20 from "./part-20";
import Part21 from "./part-21";
import "../site.css";

// The Security page, from the design artboard landing/Security.dc.html.
export default function SecurityPage() {
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/security" />
      <section className="[position:relative] [padding:64px_20px_0]">
        <Part1 />
        <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:18px]">
          <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_0.95fr)_minmax(0,_1.15fr)] [gap:40px] [align-items:center]">
            <Part2 />
            <Part3 />
          </div>
        </div>
      </section>
      <section className="[padding:72px_20px_0]" id="standard">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <div className="[position:relative] [overflow:hidden] [background:linear-gradient(135deg,_#ffffff_0%,_#eef3fd_60%,_#e3ebfd_100%)] [border:1px_solid_#dfe6f5] [border-radius:32px] [padding:34px] [display:flex] [flex-direction:column] [gap:26px]">
            <Part4 />
            <div className="lp-2 [position:relative] [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1.15fr)] [gap:36px] [align-items:stretch]">
              <Part5 />
              <div className="lp-std [display:grid] [grid-template-columns:repeat(2,_minmax(0,_1fr))] [grid-auto-rows:1fr] [gap:12px]">
                <Part6 />
                <Part7 />
              </div>
            </div>
            <Part8 />
          </div>
        </div>
      </section>
      <section className="[padding:80px_20px_0]" id="isolation">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part9 />
          <div className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:28px] [padding:24px] [display:flex] [flex-direction:column] [gap:14px]">
            <Part10 />
            <Part11 />
          </div>
          <Part12 />
        </div>
      </section>
      <section className="[padding:80px_20px_0]" id="controls">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part13 />
          <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:16px]">
            <Part14 />
            <Part15 />
            <Part16 />
            <Part17 />
            <Part18 />
            <Part19 />
          </div>
        </div>
      </section>
      <Part20 />
      <Part21 />
      <SiteFooter />
    </div>
  );
}
