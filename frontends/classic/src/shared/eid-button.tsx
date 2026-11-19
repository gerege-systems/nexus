import { ArrowRight } from "lucide-react";

import { EidWordmark } from "./eid-wordmark";
import "./eid-button.css";

// e-ID Mongolia's blue sign-in button (the 2026-11 design; public/eid-login.js
// draws the same): the wordmark in white, a rule, «Нэвтрэх →». The headers
// draw it inside a <button> or <Link> with className="eid-btn eid-btn--compact";
// the sign-in pages' widget follows EID_BUTTON instead.
export function EidButtonFace({ label }: { label: string }) {
  return (
    <>
      <EidWordmark height={15} />
      <span className="eid-btn__sep" aria-hidden="true" />
      <span className="eid-btn__label">{label}</span>
      <ArrowRight aria-hidden="true" size={16} strokeWidth={2.4} />
    </>
  );
}
