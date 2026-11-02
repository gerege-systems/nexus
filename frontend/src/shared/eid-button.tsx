import { ArrowRight } from "lucide-react";

import "./eid-button.css";

// e-ID Mongolia's blue sign-in button (the 2026-11 design; public/eid-login.js
// draws the same): its wordmark on a white chip, the label, an arrow. Goes
// inside a <button> or <Link> with className="eid-btn eid-btn--compact"
// (eid-button.css). The headers always draw this one; EID_BUTTON picks only
// the sign-in widget's.
export function EidButtonFace({ label }: { label: string }) {
  return (
    <>
      <span className="eid-btn__chip">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/eid-wordmark.svg" alt="e-ID" width={42} height={15} />
      </span>
      <span className="eid-btn__label">{label}</span>
      <ArrowRight aria-hidden="true" size={16} strokeWidth={2.4} />
    </>
  );
}
