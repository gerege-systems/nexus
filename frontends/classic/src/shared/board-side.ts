"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * The board's third column (portals/me/board/board-shell.tsx): on a computer, a screen's picked item stands
 * at the frame's right edge, full height, as contract.mn's settings draw it. A screen portals its panel here;
 * the column shows only while something is in it. Elsewhere (a phone, a tablet, an organisation's shell) the
 * screen keeps its panel itself.
 */
export const BOARD_SIDE = "board-side";

const LG = "(min-width: 1024px)";

/** A computer's width (lg), where the board draws its third column. */
export function useWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(LG);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(LG).matches,
    () => false,
  );
}

/** The column to portal into: there and on a computer, or null. */
export function useBoardSide(): HTMLElement | null {
  const wide = useWide();
  const [node, setNode] = useState<HTMLElement | null>(null);
  useEffect(() => setNode(document.getElementById(BOARD_SIDE)), []);
  return wide ? node : null;
}
