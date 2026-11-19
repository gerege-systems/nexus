"use client";

// The platform drawn on the left is the Subsystems artboard's scene: the Login
// artboard's first six parts were its parts 2–7 line for line, so it is drawn
// from there (subsystems/scene.tsx draws the same one).
import Platform from "../subsystems/platform";
// The turning mark is that scene's too: the Login artboard's own had the rim of
// sixty slices that subsystems/part-9.tsx explains away.
import Mark from "../subsystems/part-9";
import Part9 from "./part-9";
import SignInColumn from "./sign-in-column";
import type { ReactNode } from "react";
import "../site.css";
import { useT } from "../t";

// The sign-in screen's frame, from the design artboard landing/Login.dc.html:
// the platform drawn on the left, the real sign-in form in the column on the right.
export default function SiteSignInFrame({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  const t = useT();
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <div className="lp-2 [min-height:100vh] [display:grid] [grid-template-columns:minmax(0,_1fr)_480px]">
        <div className="si-scene [position:relative] [overflow:hidden] [padding:36px_44px_28px] [background:linear-gradient(160deg,_#eef3fd_0%,_#f5f7fc_55%,_#eef1fb_100%)] [border-right:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:20px]">
          <div
            className="[position:absolute] [left:50%] [top:52%] [width:125%] [max-width:1300px] [transform:translate(-50%,_-50%)] [opacity:0.55] [pointer-events:none]"
            aria-hidden="true"
          >
            <div className="[position:relative]">
              <Platform label={t("Gerege Nexus ба зургаан хаяг")} />
              <div
                className="[position:absolute] [left:50%] [top:38.1%] [width:7.6%] [aspect-ratio:1] [transform:translate(-50%,_-50%)] [perspective:900px] [pointer-events:none]"
                aria-hidden="true"
              >
                <div className="nx-bob [position:absolute] [inset:0]">
                  <div className="nx-coin [position:absolute] [inset:0] [transform-style:preserve-3d]">
                    <Mark />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <Part9 />
        </div>
        <SignInColumn aside={aside}>{children}</SignInColumn>
      </div>
    </div>
  );
}
