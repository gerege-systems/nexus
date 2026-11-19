"use client";

import { useEffect } from "react";

/**
 * Asks the browser to confirm before the tab closes or navigates away while
 * `dirty` is true.
 *
 * Only the standard `beforeunload` handshake: the browser shows its own
 * wording (custom text has not been honoured for years), and the handler is
 * registered only while there is something to lose, so a clean screen does not
 * nag. In-app navigation through Next's router is not covered — that is a
 * different hook, and none of the screens using this one link away mid-edit.
 */
export function useUnsavedChanges(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Legacy browsers read this instead of the call above.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
