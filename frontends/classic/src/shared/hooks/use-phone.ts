"use client";

import { useSyncExternalStore } from "react";

// A phone is below `md`. The server and the
// first paint assume the board.
// Asked as "is it at least md", the way the shell asks (tests/setup.ts answers
// every query true, which is the desktop).
const WIDE = "(min-width: 768px)";
export function usePhone(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => !window.matchMedia(WIDE).matches,
    () => false,
  );
}
