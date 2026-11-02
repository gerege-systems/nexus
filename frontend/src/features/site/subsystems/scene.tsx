"use client";

import { useEffect, useRef } from "react";

import { css } from "../css";
import { useT } from "../t";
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
import { useVals } from "./vals";

// The platform and its six addresses, drawn in 3D with the turning mark, a
// button that opens it full screen, and under it the strip that names each
// address — one picture (the Subsystems artboard's scene).
export default function Scene() {
  const t = useT();
  const v = useVals();
  const svg = useRef<SVGSVGElement>(null);
  // On a phone the SVG's own <animate>s stop too (site.css stops the rest).
  useEffect(() => {
    if (window.matchMedia("(max-width: 1000px)").matches) svg.current?.pauseAnimations();
  }, []);
  return (
    <div className="[display:flex] [flex-direction:column] [gap:16px]">
      <div style={css(v.fsWrap)}>
        <div style={css(v.fsCard)}>
          <div style={css(v.fsInner)}>
            <svg
              ref={svg}
              className="[display:block]"
              role="img"
              aria-label={t("Gerege Nexus ба зургаан хаяг")}
              viewBox="0 0 1160 690"
              width="100%"
            >
              <Part2 />
              <g transform="translate(580,362) scale(0.74) translate(-580,-318)">
                <Part3 />
                <Part4 />
                <Part5 />
                <Part6 />
              </g>
              <Part7 />
            </svg>
            <div
              className="[position:absolute] [left:50%] [top:38.1%] [width:7.6%] [aspect-ratio:1] [transform:translate(-50%,_-50%)] [perspective:900px] [pointer-events:none]"
              aria-hidden="true"
            >
              <div className="nx-bob [position:absolute] [inset:0]">
                <div className="nx-coin [position:absolute] [inset:0] [transform-style:preserve-3d]">
                  <Part8 />
                  <Part9 />
                </div>
              </div>
            </div>
          </div>
          <Part10 v={v} />
        </div>
      </div>
      <Part11 />
    </div>
  );
}
