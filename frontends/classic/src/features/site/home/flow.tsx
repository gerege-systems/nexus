"use client";

import Part3 from "./part-3";
import Part4 from "./part-4";
import Part5 from "./part-5";

// The platform drawn as its request path: middleware, the three planes, the
// kernel and the database (the Home artboard's diagram).
export default function Flow() {
  return (
    <div className="[background:linear-gradient(180deg,_#ffffff,_#f3f6fd)] [border:1px_solid_#e3e9f6] [border-radius:32px] [padding:28px] [display:flex] [flex-direction:column] [gap:14px] [box-shadow:0_30px_60px_-36px_rgba(15,26,74,0.3)]">
      <Part3 />
      <Part4 />
      <Part5 />
    </div>
  );
}
