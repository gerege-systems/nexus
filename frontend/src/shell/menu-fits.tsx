"use client";

import React, { useEffect, useRef } from "react";

function scrollParent(node: HTMLElement): HTMLElement | null {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

/**
 * Whether the menu inside would fit its scrolling panel with every group open.
 *
 * Measured against the fully open height whatever is folded right now — where
 * the menu ends, plus what each folded list hides — so the answer does not
 * flip when the groups it decides about open or close. A panel that is not
 * laid out (hidden, jsdom) reports nothing.
 */
export function MenuFits({ onChange, children }: { onChange: (fits: boolean) => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // The latest handler, for a measurement that reports later. Before the effect that measures, so its first reading has it.
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });
  useEffect(() => {
    const node = box.current;
    const scroller = node && scrollParent(node);
    if (!node || !scroller || typeof ResizeObserver === "undefined") return;
    let last: boolean | undefined;
    const measure = () => {
      if (scroller.clientHeight === 0) return;
      // Mid-fold the lists' heights do not add up to the open height (measured
      // 1016–1040px for a 924px menu), so the answer flipped, unfolded or folded
      // every group, and flipped back — the menu shook. The fold's end measures.
      if (node.getAnimations?.({ subtree: true }).some((a) => (a as CSSTransition).transitionProperty === "grid-template-rows")) return;
      let hidden = 0;
      node.querySelectorAll<HTMLElement>("[data-collapsed] > ul").forEach((list) => (hidden += list.scrollHeight - list.clientHeight));
      // Where the menu ends inside the scroller's content (not scrollHeight:
      // that is never less than the scroller's own height).
      const end =
        node.getBoundingClientRect().bottom -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop +
        (parseFloat(getComputedStyle(scroller).paddingBottom) || 0);
      const fits = end + hidden <= scroller.clientHeight + 1;
      if (fits !== last) report.current((last = fits));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    observer.observe(node);
    node.addEventListener("transitionend", measure);
    measure();
    return () => {
      observer.disconnect();
      node.removeEventListener("transitionend", measure);
    };
  }, []);
  return <div ref={box}>{children}</div>;
}
