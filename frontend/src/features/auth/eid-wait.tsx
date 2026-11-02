import type { ReactNode } from "react";

import { EidWordmark } from "@/shared/eid-wordmark";
import "./eid-wait.css";

// The page a sign-in passes through on its way back from e-ID: a light card
// with e-ID's mark and, while it waits, a small spinner. The answer (or the
// way back) replaces the spinner when there is one.
export function EidWait({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <main className="eid-callback">
      <div className="eid-callback__card" role="status" aria-live="polite">
        <span className="eid-callback__mark">
          <EidWordmark height={20} />
        </span>
        {action ? null : <span className="eid-callback__spin" aria-hidden="true" />}
        <h1>{title}</h1>
        {text ? <p>{text}</p> : null}
        {action}
      </div>
    </main>
  );
}
