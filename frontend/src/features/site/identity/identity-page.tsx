import SiteFooter from "../site-footer";
import SiteHeader from "../site-header";
import Part1 from "./part-1";
import Part2 from "./part-2";
import Part3 from "./part-3";
import Part4 from "./part-4";
import Part5 from "./part-5";
import "../site.css";

// The Identity page, from the design artboard landing/Identity.dc.html.
export default function IdentityPage() {
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active="/identity" />
      <Part1 />
      <Part2 />
      <section className="[padding:80px_20px_0]" id="idp">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part3 />
          <Part4 />
        </div>
      </section>
      <Part5 />
      <SiteFooter />
    </div>
  );
}
