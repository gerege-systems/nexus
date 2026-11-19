import Part1 from "./part-1";
import Part2 from "./part-2";
import Part3 from "./part-3";
import Part4 from "./part-4";
import Part5 from "./part-5";
import "../site.css";

// The Identity page, from the design artboard landing/Identity.dc.html.
// One section of /about (the old address redirects there).
export default function IdentityPage() {
  const body = (
    <>
      <Part1 />
      <Part2 />
      <section className="[padding:80px_20px_0]" id="idp">
        <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:24px]">
          <Part3 />
          <Part4 />
        </div>
      </section>
      <Part5 />
    </>
  );
  return <div id="identity">{body}</div>;
}
