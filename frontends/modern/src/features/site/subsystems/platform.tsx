"use client";

import { useEffect, useRef } from "react";

import Lights from "./lights";
import Packets from "./packets";
import Part2 from "./part-2";
import Part3 from "./part-3";
import Part4 from "./part-4";
import Part5 from "./part-5";
import Part6 from "./part-6";
import Part7 from "./part-7";

const VIEW = "0 0 1160 690";
const STAGE = "translate(580,362) scale(0.74) translate(-580,-318)";
// A drawing laid exactly over the first one.
const OVER = "[display:block] [position:absolute] [left:0] [top:0] [pointer-events:none]";

// The platform and its six addresses (the Subsystems artboard's scene), drawn
// as four pictures one over another, in the artboard's own order: the floor and
// its tracks, what moves on the floor, the buildings, what moves on them. As
// one picture every frame repainted all of it — some seven hundred shapes with
// their gradients and blurs — to move a few dots, and an idle page took a whole
// processor core. Now the two that move are layers of their own (.nx-moving in
// site.css) and a frame repaints only those. The four share one box
// (.nx-stage), a layer itself, so they land on the same pixels.
export default function Platform({ label }: { label: string }) {
  const under = useRef<SVGSVGElement>(null);
  const over = useRef<SVGSVGElement>(null);
  // On a phone the SVG's own <animate>s stop too (site.css stops the rest).
  useEffect(() => {
    if (!window.matchMedia("(max-width: 1000px)").matches) return;
    under.current?.pauseAnimations();
    over.current?.pauseAnimations();
  }, []);
  return (
    <div className="nx-stage [position:relative]">
      <svg className="[display:block]" role="img" aria-label={label} viewBox={VIEW} width="100%">
        <Part2 />
        <g transform={STAGE}>
          <Part3 />
        </g>
      </svg>
      <svg ref={under} className={`nx-moving ${OVER}`} aria-hidden="true" viewBox={VIEW} width="100%">
        <g transform={STAGE}>
          <Packets />
        </g>
      </svg>
      <svg className={OVER} aria-hidden="true" viewBox={VIEW} width="100%">
        <g transform={STAGE}>
          <Part4 />
          <Part5 />
          <Part6 />
        </g>
        <Part7 />
      </svg>
      <svg ref={over} className={`nx-moving ${OVER}`} aria-hidden="true" viewBox={VIEW} width="100%">
        <g transform={STAGE}>
          <Lights />
        </g>
      </svg>
    </div>
  );
}
