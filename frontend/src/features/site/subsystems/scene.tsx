"use client";

import { css } from "../css";
import { useT } from "../t";
import Platform from "./platform";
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
  return (
    <div className="[display:flex] [flex-direction:column] [gap:16px]">
      <div style={css(v.fsWrap)}>
        <div style={css(v.fsCard)}>
          <div style={css(v.fsInner)}>
            <Platform label={t("Gerege Nexus ба зургаан хаяг")} />
            <div
              className="[position:absolute] [left:50%] [top:38.1%] [width:7.6%] [aspect-ratio:1] [transform:translate(-50%,_-50%)] [perspective:900px] [pointer-events:none]"
              aria-hidden="true"
            >
              <div className="nx-bob [position:absolute] [inset:0]">
                <div className="nx-coin [position:absolute] [inset:0] [transform-style:preserve-3d]">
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
